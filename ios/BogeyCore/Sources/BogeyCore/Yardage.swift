import Foundation

// Distances for one hole from one spot, in metres. From public/core/yardage.js, slope.js and wind.js.

public struct GreenDistances: Sendable, Equatable {
    public let onGreen: Bool, front: Double?, center: Double, back: Double?
}

/// Front and back are where the straight line from you through the middle of the green enters and leaves it.
public func distances(from p: Spot, to green: Green) -> GreenDistances {
    let c = p.distance(to: green.center)
    if inside(p, green.poly) { return GreenDistances(onGreen: true, front: nil, center: c, back: nil) }
    guard green.about != true, let r = ray(from: p, through: green.center, crossing: green.poly) else { return GreenDistances(onGreen: false, front: nil, center: c, back: nil) }
    return GreenDistances(onGreen: false, front: r.near, center: c, back: r.far)
}

public struct Hazard: Sendable {
    public enum Kind: String, Sendable { case bunker, water, stream }
    public enum Where: String, Sendable { case left, right, across }
    struct Edge: Sendable { let p: Spot, along: Double }
    public let kind: Kind, side: Where
    let shape: [Spot], closed: Bool
    var from = 0.0, to = 0.0, near = Spot(0, 0), far = Spot(0, 0), edge: [Edge] = []
}
public struct HazardDistance: Sendable, Identifiable {
    public let kind: Hazard.Kind, side: Hazard.Where, reach, carry: Double, reachPoint, carryPoint: Spot
    public let id: Int
    public var middle: Spot { reachPoint.toward(carryPoint, 0.5) }
    /// "134-151", or one number when both are the same.
    public func words(_ dash: String = "-") -> String {
        let a = yards(reach), b = yards(carry)
        if kind == .stream && side != .across { return "from \(a)" }
        return b - a < 3 ? "\(a)" : "\(a)\(dash)\(b)"
    }
}

private let corridor = 40.0, sample = 3.0

private func dense(_ poly: [Spot], closed: Bool) -> [Spot] {
    var out: [Spot] = []
    for i in 0 ..< poly.count - (closed ? 0 : 1) {
        let a = poly[i], b = poly[(i + 1) % poly.count], n = max(1, Int((a.distance(to: b) / sample).rounded(.up)))
        for k in 0 ..< n { out.append(Spot(a.x + (b.x - a.x) * Double(k) / Double(n), a.y + (b.y - a.y) * Double(k) / Double(n))) }
    }
    if !closed, let l = poly.last { out.append(l) }
    return out
}
/// Stretches of the line of play that run through a closed shape. A green can sit in a lake.
private func crossings(_ line: [Spot], _ total: Double, _ shape: [Spot], _ green: [Spot]) -> [(Double, Double)] {
    var out: [(Double, Double)] = [], start: Double?, s = 0.0
    while s <= total {
        let q = point(on: line, at: s), wet = inside(q, shape) && !inside(q, green)
        if wet, start == nil { start = s }
        if !wet, let a = start { out.append((a, s)); start = nil }
        s += 1
    }
    if let a = start { out.append((a, total)) }
    return out.filter { $0.1 - $0.0 >= 3 }
}
/// Where an open line, like a creek, cuts the line of play.
private func cuts(_ line: [Spot], _ stream: [Spot]) -> [Double] {
    var out: [Double] = [], s = 0.0
    for (a, b) in zip(line, line.dropFirst()) {
        let len = a.distance(to: b), u = Spot((b.x - a.x) / len, (b.y - a.y) / len)
        for (c, d) in zip(stream, stream.dropFirst()) {
            let c1 = u.x * (c.y - a.y) - u.y * (c.x - a.x), c2 = u.x * (d.y - a.y) - u.y * (d.x - a.x)
            if (c1 > 0) == (c2 > 0) { continue }
            let t = c1 / (c1 - c2), at = u.x * (c.x + t * (d.x - c.x) - a.x) + u.y * (c.y + t * (d.y - c.y) - a.y)
            if at >= 0 && at <= len { out.append(s + at) }
        }
        s += len
    }
    return out
}

/// Hazards on a hole's line of play. Once a hole: it doesn't depend on where you stand.
public func hazards(on hole: Hole, _ features: Features, holes: [Hole]) -> [Hazard] {
    var out: [Hazard] = []
    let total = hole.length, last = hole.line[hole.line.count - 1], reach = Box(hole.line).grown(corridor + 31)
    func add(_ kind: Hazard.Kind, _ shape: [Spot], _ closed: Bool) {
        guard shape.count > 1, Box(shape).touches(reach) else { return }
        struct Q { let p: Spot, along, side, off: Double }
        var pts: [Q] = []
        for q in dense(shape, closed: closed) {
            let l = locate(q, on: hole.line), past = l.along >= total - 0.01 ? q.distance(to: last) : 0
            if l.distance <= corridor && past <= 30 { pts.append(Q(p: q, along: l.along + past, side: l.side, off: l.distance)) }
        }
        guard let off = pts.map(\.off).min() else { return }
        if kind == .bunker && off > 18 { // far from this line and clearly closer to another hole's
            let k = 1 / Double(shape.count), mid = shape.reduce(Spot(0, 0), +) * k, mine = locate(mid, on: hole.line).distance
            if holes.contains(where: { $0.n != hole.n && locate(mid, on: $0.line).distance < mine * 0.8 }) { return }
        }
        let across = closed ? crossings(hole.line, total, shape, hole.green.poly) : cuts(hole.line, shape).map { ($0, $0) }
        for (a, b) in across { out.append(Hazard(kind: kind, side: .across, shape: shape, closed: closed, from: a, to: b, near: point(on: hole.line, at: a), far: point(on: hole.line, at: b))) }
        for side in [Hazard.Where.left, .right] {
            let mine = pts.filter { q in (side == .left ? q.side < 0 : q.side >= 0) && !across.contains { q.along > $0.0 - 12 && q.along < $0.1 + 12 } }
            guard let hi = mine.map(\.along).max(), let lo = mine.map(\.along).min() else { continue }
            if (!across.isEmpty && hi - lo < 30) || (!closed && hi - lo < 15) { continue }
            if across.isEmpty && pts.count > mine.count * 2 { continue } // mostly on the other side
            out.append(Hazard(kind: kind, side: side, shape: shape, closed: closed, edge: mine.map { .init(p: $0.p, along: $0.along) }))
        }
    }
    features.bunkers.forEach { add(.bunker, $0, true) }
    features.water.forEach { add(.water, $0.poly, true) }
    features.streams.forEach { add(.stream, $0, false) }
    // The map often draws one creek as a line and as a shape or two. Say each crossing once, by its widest.
    let wet = out.indices.filter { out[$0].side == .across && out[$0].kind != .bunker }.sorted { let a = out[$0], b = out[$1]; return a.to - a.from != b.to - b.from ? a.to - a.from > b.to - b.from : $0 < $1 }
    var kept: [Int] = []
    for i in wet where !kept.contains(where: { out[i].from > out[$0].from - 5 && out[i].to < out[$0].to + 5 }) { kept.append(i) }
    return out.indices.filter { !wet.contains($0) || kept.contains($0) }.map { out[$0] }
}

/// How far to reach and to carry each one from where you stand. Anything behind you is dropped.
public func distances(from p: Spot, on hole: Hole, to list: [Hazard]) -> [HazardDistance] {
    let me = locate(p, on: hole.line).along
    var out: [HazardDistance] = []
    for (i, h) in list.enumerated() {
        let within = h.closed && inside(p, h.shape)
        if h.side == .across {
            if h.to < me - 1 { continue }
            out.append(HazardDistance(kind: h.kind, side: .across, reach: within || h.from < me ? 0 : p.distance(to: h.near), carry: p.distance(to: h.far), reachPoint: h.near, carryPoint: h.far, id: i))
            continue
        }
        let ahead = h.edge.filter { $0.along >= me - 2 }.map { (d: p.distance(to: $0.p), p: $0.p) }
        guard let near = ahead.min(by: { $0.d < $1.d }), let far = ahead.max(by: { $0.d < $1.d }), far.d >= 5 else { continue }
        out.append(HazardDistance(kind: h.kind, side: h.side, reach: within ? 0 : near.d, carry: far.d, reachPoint: near.p, carryPoint: far.p, id: i))
    }
    return out.sorted { $0.reach != $1.reach ? $0.reach < $1.reach : $0.id < $1.id }
}

/// Where the wind comes from, in degrees clockwise from north, and mph.
public struct Wind: Codable, Sendable, Equatable { public var speed, from: Double; public init(speed: Double, from: Double) { self.speed = speed; self.from = from } }

public struct Plays: Sendable { public let distance, climb, wind, total: Double }
/// What a shot plays like. A yard of climb plays a yard longer. Into the wind adds 1% a mph, downwind takes off half that.
public func plays(from a: Spot, to b: Spot, on course: Course, wind: Wind?) -> Plays {
    let d = a.distance(to: b), climb = course.hills ? max(-d, course.elevation.height(b) - course.elevation.height(a)) : 0
    var w = 0.0
    if let wind, wind.speed > 0, d > 0 {
        let r = wind.from * .pi / 180, head = (wind.speed * sin(r) * (b.x - a.x) + wind.speed * cos(r) * (b.y - a.y)) / d
        w = d * head * (head > 0 ? 0.01 : 0.005)
    }
    return Plays(distance: d, climb: climb, wind: w, total: max(0, d + climb + w))
}

/// Radius of the ring drawn at a target: 7% of the shot, never under 5 m or over 16 m.
public func ringRadius(_ d: Double) -> Double { max(5, min(16, d * 0.07)) }

public struct Slope: Sendable { public let gx, gy, percent: Double; public let downhill: Spot }
private let sigma = 1.5
/// The best-fit plane through the heights around a point. Smooths survey noise, so nothing narrower than about 4 yards shows.
public func slope(_ g: Grid, at p: Spot) -> Slope? {
    let r = Int((3 * sigma).rounded(.up)), cx = Int(((p.x - g.x0) / g.step + 0.5).rounded(.down)), cy = Int(((p.y - g.y0) / g.step + 0.5).rounded(.down)), z0 = Double(g.z[0])
    var w = 0.0, wx = 0.0, wy = 0.0, wz = 0.0, xx = 0.0, xy = 0.0, yy = 0.0, xz = 0.0, yz = 0.0
    guard cx - r < g.nx, cx + r >= 0, cy - r < g.ny, cy + r >= 0 else { return nil }
    for j in max(0, cy - r) ... min(g.ny - 1, cy + r) { for i in max(0, cx - r) ... min(g.nx - 1, cx + r) {
        let dx = g.x0 + Double(i) * g.step - p.x, dy = g.y0 + Double(j) * g.step - p.y, d2 = dx * dx + dy * dy
        if d2 > 9 * sigma * sigma { continue }
        let k = exp(-d2 / (2 * sigma * sigma)), z = Double(g.z[j * g.nx + i]) - z0
        w += k; wx += k * dx; wy += k * dy; wz += k * z; xx += k * dx * dx; xy += k * dx * dy; yy += k * dy * dy; xz += k * dx * z; yz += k * dy * z
    } }
    guard w > 0 else { return nil }
    let a = xx - wx * wx / w, b = xy - wx * wy / w, c = yy - wy * wy / w, q = xz - wx * wz / w, s = yz - wy * wz / w, det = a * c - b * b
    guard abs(det) > 1e-9 else { return nil }
    let gx = (q * c - s * b) / det, gy = (s * a - q * b) / det, m = hypot(gx, gy)
    return Slope(gx: gx, gy: gy, percent: m * 100, downhill: m > 1e-6 ? Spot(-gx / m, -gy / m) : Spot(0, 0))
}
public let slopeBands: [Double] = [1, 2, 3, 4, 6]
public func band(_ percent: Double) -> Int { slopeBands.firstIndex { percent < $0 } ?? slopeBands.count }

/// A ball-to-pin line. cross > 0 means the green falls to the right as you look at the pin. It doesn't predict break: that needs green speed.
public func putt(_ g: Grid, ball: Spot, pin: Spot) -> (length: Double, climb: Double, cross: Double) {
    let len = ball.distance(to: pin)
    if len < 0.05 { return (len, 0, 0) }
    let u = Spot((pin.x - ball.x) / len, (pin.y - ball.y) / len), n = max(2, Int((len / 0.5).rounded(.up)))
    var cross = 0.0, along = 0.0
    for i in 0 ..< n { if let s = slope(g, at: ball + u * ((Double(i) + 0.5) / Double(n) * len)) { along += s.gx * u.x + s.gy * u.y; cross -= s.gx * u.y - s.gy * u.x } }
    return (len, along / Double(n) * len, cross / Double(n) * 100)
}
