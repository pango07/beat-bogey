import Foundation

// Plane geometry on local metres. x is east, y is north, both from the course's origin. From public/core/geo.js.

public let metresPerYard = 0.9144
public func yards(_ metres: Double) -> Int { Int((metres / metresPerYard).rounded()) }

public struct Spot: Hashable, Sendable, Codable {
    public var x: Double, y: Double
    public init(_ x: Double, _ y: Double) { self.x = x; self.y = y }
    public init(from decoder: Decoder) throws {
        var c = try decoder.unkeyedContainer()
        x = try c.decode(Double.self); y = try c.decode(Double.self)
    }
    public func encode(to encoder: Encoder) throws {
        var c = encoder.unkeyedContainer()
        try c.encode(x); try c.encode(y)
    }
    public static func + (a: Spot, b: Spot) -> Spot { Spot(a.x + b.x, a.y + b.y) }
    public static func - (a: Spot, b: Spot) -> Spot { Spot(a.x - b.x, a.y - b.y) }
    public static func * (a: Spot, k: Double) -> Spot { Spot(a.x * k, a.y * k) }
    public func distance(to p: Spot) -> Double { hypot(x - p.x, y - p.y) }
    public func toward(_ p: Spot, _ t: Double) -> Spot { Spot(x + (p.x - x) * t, y + (p.y - y) * t) }
}

public struct Origin: Codable, Sendable, Hashable {
    public let lat, lon, mPerDegLat, mPerDegLon: Double
    public func spot(lat la: Double, lon lo: Double) -> Spot { Spot((lo - lon) * mPerDegLon, (la - lat) * mPerDegLat) }
    public func coordinate(_ p: Spot) -> (lat: Double, lon: Double) { (lat + p.y / mPerDegLat, lon + p.x / mPerDegLon) }
}

public struct Box: Sendable, Hashable {
    public var x0 = Double.infinity, y0 = Double.infinity, x1 = -Double.infinity, y1 = -Double.infinity
    public init<S: Sequence>(_ points: S) where S.Element == Spot {
        for p in points { x0 = min(x0, p.x); y0 = min(y0, p.y); x1 = max(x1, p.x); y1 = max(y1, p.y) }
    }
    public init(x0: Double, y0: Double, x1: Double, y1: Double) { self.x0 = x0; self.y0 = y0; self.x1 = x1; self.y1 = y1 }
    public func grown(_ m: Double) -> Box { Box(x0: x0 - m, y0: y0 - m, x1: x1 + m, y1: y1 + m) }
    public func touches(_ b: Box) -> Bool { x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0 }
}

public func inside(_ p: Spot, _ poly: [Spot]) -> Bool {
    guard var b = poly.last else { return false }
    var hit = false
    for a in poly {
        if (a.y > p.y) != (b.y > p.y), p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x { hit.toggle() }
        b = a
    }
    return hit
}

public func nearestOnSegment(_ p: Spot, _ a: Spot, _ b: Spot) -> (point: Spot, t: Double, distance: Double) {
    let d = b - a, l2 = d.x * d.x + d.y * d.y
    let t = l2 > 0 ? max(0, min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y) / l2)) : 0
    let q = a + d * t
    return (q, t, p.distance(to: q))
}

/// Distance to the outline, or 0 when inside.
public func distance(_ p: Spot, toOutline poly: [Spot]) -> Double {
    if inside(p, poly) { return 0 }
    var best = Double.infinity
    for i in poly.indices { best = min(best, nearestOnSegment(p, poly[i], poly[(i + 1) % poly.count]).distance) }
    return best
}

public func length(of line: [Spot]) -> Double { zip(line, line.dropFirst()).reduce(0) { $0 + $1.0.distance(to: $1.1) } }

public struct Along: Sendable { public let point: Spot, distance, along, side: Double }

/// Closest place on a path. along: metres from its start. side: + right of play, - left.
public func locate(_ p: Spot, on line: [Spot]) -> Along {
    var best = Along(point: line[0], distance: .infinity, along: 0, side: 0), s = 0.0
    for (a, b) in zip(line, line.dropFirst()) {
        let len = a.distance(to: b), n = nearestOnSegment(p, a, b)
        if n.distance < best.distance {
            let cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)
            best = Along(point: n.point, distance: n.distance, along: s + n.t * len, side: cross > 0 ? -n.distance : n.distance)
        }
        s += len
    }
    return best
}

public func point(on line: [Spot], at metres: Double) -> Spot {
    var d = metres
    if d <= 0 { return line[0] }
    for (a, b) in zip(line, line.dropFirst()) {
        let l = a.distance(to: b)
        if d <= l { return a.toward(b, d / l) }
        d -= l
    }
    return line[line.count - 1]
}

/// Where the ray from one spot through another crosses an outline, nearest and farthest.
public func ray(from p: Spot, through q: Spot, crossing poly: [Spot]) -> (near: Double, far: Double, nearPoint: Spot, farPoint: Spot)? {
    let d = p.distance(to: q)
    if d < 1e-6 { return nil }
    let u = Spot((q.x - p.x) / d, (q.y - p.y) / d)
    var hits: [Double] = []
    for i in poly.indices {
        let a = poly[i], b = poly[(i + 1) % poly.count]
        let ca = u.x * (a.y - p.y) - u.y * (a.x - p.x), cb = u.x * (b.y - p.y) - u.y * (b.x - p.x)
        if (ca > 0) == (cb > 0) { continue }
        let c = a.toward(b, ca / (ca - cb)), h = u.x * (c.x - p.x) + u.y * (c.y - p.y)
        if h > 0 { hits.append(h) }
    }
    guard let near = hits.min(), let far = hits.max() else { return nil }
    return (near, far, p + u * near, p + u * far)
}

/// Compass bearing, degrees clockwise from north.
public func bearing(_ a: Spot, _ b: Spot) -> Double {
    (atan2(b.x - a.x, b.y - a.y) * 180 / .pi + 360).truncatingRemainder(dividingBy: 360)
}

/// Good to a mile, anywhere, across the date line too.
public func miles(lat a: Double, lon b: Double, toLat c: Double, lon d: Double) -> Double {
    let r = Double.pi / 180, h = pow(sin((a - c) * r / 2), 2) + cos(a * r) * cos(c * r) * pow(sin((b - d) * r / 2), 2)
    return 7917.6 * asin(min(1, sqrt(h)))
}
