import Foundation

// Reads the web app's course files as they are. Formats: docs/COURSE_FORMAT.md

public struct CourseError: Error, CustomStringConvertible { public let description: String; public init(_ d: String) { description = d } }

/// A height grid. Row 0 is the south edge. Heights in metres.
public struct Grid: Sendable, Decodable {
    public let x0, y0, step: Double, nx, ny: Int
    public var z: [Float]
    public var x1: Double { x0 + Double(nx - 1) * step }
    public var y1: Double { y0 + Double(ny - 1) * step }

    enum Key: String, CodingKey { case x0, y0, nx, ny, step, base, unit, enc, z }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Key.self)
        x0 = try c.decode(Double.self, forKey: .x0); y0 = try c.decode(Double.self, forKey: .y0); step = try c.decode(Double.self, forKey: .step)
        nx = try c.decode(Int.self, forKey: .nx); ny = try c.decode(Int.self, forKey: .ny)
        let base = try c.decode(Double.self, forKey: .base), unit = try c.decode(Double.self, forKey: .unit)
        guard nx > 1, ny > 1, nx * ny < 30_000_000, let raw = Data(base64Encoded: try c.decode(String.self, forKey: .z)) else { throw CourseError("a height grid can't be read") }
        // The 3D ground is always packed small. A course's own grids say so with enc "d".
        let packed = try c.decodeIfPresent(String.self, forKey: .enc) == "d" || raw.count != 2 * nx * ny
        z = packed ? try Grid.unpack(raw, nx, ny, base, unit) : raw.withUnsafeBytes { b in
            (0 ..< nx * ny).map { Float(base + Double(Int16(littleEndian: b.loadUnaligned(fromByteOffset: 2 * $0, as: Int16.self))) * unit) }
        }
    }
    public init(x0: Double, y0: Double, nx: Int, ny: Int, step: Double, z: [Float]) { self.x0 = x0; self.y0 = y0; self.nx = nx; self.ny = ny; self.step = step; self.z = z }

    /// Each height is the difference from what three neighbours predict: one signed byte, or 0x80 and two bytes.
    static func unpack(_ d: Data, _ nx: Int, _ ny: Int, _ base: Double, _ unit: Double) throws -> [Float] {
        var v = [Int32](repeating: 0, count: nx * ny), z = [Float](repeating: 0, count: nx * ny), i = 0, k = 0
        try d.withUnsafeBytes { (b: UnsafeRawBufferPointer) in
            for j in 0 ..< ny { for x in 0 ..< nx {
                guard i < b.count else { throw CourseError("a height grid is the wrong size") }
                var e = Int32(Int8(bitPattern: b[i])); i += 1
                if e == -128 {
                    guard i + 1 < b.count else { throw CourseError("a height grid is the wrong size") }
                    e = Int32(Int16(bitPattern: UInt16(b[i]) | UInt16(b[i + 1]) << 8)); i += 2
                }
                v[k] = e + (x > 0 ? v[k - 1] : 0) + (j > 0 ? v[k - nx] : 0) - (x > 0 && j > 0 ? v[k - nx - 1] : 0)
                z[k] = Float(base + Double(v[k]) * unit); k += 1
            } }
            guard i == b.count else { throw CourseError("a height grid is the wrong size") }
        }
        return z
    }

    public func has(_ p: Spot) -> Bool { p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 }
    /// Eased between cells, and held at the edge outside.
    public func height(_ p: Spot) -> Double {
        let cx = max(0, min(Double(nx) - 1.001, (p.x - x0) / step)), cy = max(0, min(Double(ny) - 1.001, (p.y - y0) / step))
        let i = Int(cx), j = Int(cy), fx = cx - Double(i), fy = cy - Double(j), k = j * nx + i
        return (Double(z[k]) * (1 - fx) + Double(z[k + 1]) * fx) * (1 - fy) + (Double(z[k + nx]) * (1 - fx) + Double(z[k + nx + 1]) * fx) * fy
    }
    /// The part that covers a box, on the same cells.
    public func cropped(_ b: Box) -> Grid {
        let a = max(0, Int(((b.x0 - x0) / step).rounded(.down))), c = max(0, Int(((b.y0 - y0) / step).rounded(.down)))
        let e = min(nx - 1, Int(((b.x1 - x0) / step).rounded(.up))), f = min(ny - 1, Int(((b.y1 - y0) / step).rounded(.up)))
        let w = e - a + 1, h = f - c + 1
        var out: [Float] = []; out.reserveCapacity(w * h)
        for j in 0 ..< h { let s = (c + j) * nx + a; out += z[s ..< s + w] }
        return Grid(x0: x0 + Double(a) * step, y0: y0 + Double(c) * step, nx: w, ny: h, step: step, z: out)
    }
}

public struct Green: Decodable, Sendable {
    public let poly: [Spot], center: Spot
    public let grid: Grid?
    /// The map has no outline here, so only the middle is known.
    public let about: Bool?
}
public struct Tee: Decodable, Sendable { public let poly: [Spot], c: Spot }

public struct Hole: Decodable, Sendable, Identifiable {
    public let n: Int, par: Int
    public let line: [Spot], green: Green, tees: [Tee]
    public let si: Int?, parGuess: Bool?
    public var id: Int { n }
    public let length: Double
    public var tee: Spot { line[0] }
    enum Key: String, CodingKey { case n, par, line, green, tees, si, parGuess }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Key.self)
        n = try c.decode(Int.self, forKey: .n); par = try c.decode(Int.self, forKey: .par)
        line = try c.decode([Spot].self, forKey: .line); green = try c.decode(Green.self, forKey: .green)
        tees = try c.decodeIfPresent([Tee].self, forKey: .tees) ?? []
        si = try c.decodeIfPresent(Int.self, forKey: .si); parGuess = try c.decodeIfPresent(Bool.self, forKey: .parGuess)
        guard line.count > 1, green.poly.count > 2 else { throw CourseError("hole \(n) isn't drawn") }
        length = BogeyCore.length(of: line)
    }
}

public struct Features: Decodable, Sendable {
    public struct Water: Decodable, Sendable { public let poly: [Spot]; public let name: String? }
    public let fairways, bunkers, greens, range, scrub, streams, paths: [[Spot]], water: [Water]
    enum Key: String, CodingKey { case fairways, bunkers, greens, range, scrub, streams, paths, water }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Key.self)
        func list(_ k: Key) throws -> [[Spot]] { try c.decodeIfPresent([[Spot]].self, forKey: k) ?? [] }
        fairways = try list(.fairways); bunkers = try list(.bunkers); greens = try list(.greens); range = try list(.range)
        scrub = try list(.scrub); streams = try list(.streams); paths = try list(.paths)
        water = try c.decodeIfPresent([Water].self, forKey: .water) ?? []
    }
}

public struct Course: Decodable, Sendable {
    public let format, id, name, city: String
    public let origin: Origin, holes: [Hole], features: Features, elevation: Grid
    public let attribution: [String]
    /// False when the heights are only a rough picture, so there's no uphill or downhill yardage.
    public let hills: Bool
    public var pars: [Int] { holes.map(\.par) }
    enum Key: String, CodingKey { case format, id, name, city, origin, holes, features, elevation, attribution }
    struct Rough: Decodable { let rough: Bool? }
    public init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: Key.self)
        format = try c.decode(String.self, forKey: .format)
        guard format == "golfpack/1" else { throw CourseError("not a course this version can play") }
        id = try c.decode(String.self, forKey: .id); name = try c.decode(String.self, forKey: .name); city = try c.decode(String.self, forKey: .city)
        origin = try c.decode(Origin.self, forKey: .origin); holes = try c.decode([Hole].self, forKey: .holes)
        features = try c.decode(Features.self, forKey: .features); elevation = try c.decode(Grid.self, forKey: .elevation)
        attribution = try c.decodeIfPresent([String].self, forKey: .attribution) ?? []
        hills = try c.decode(Rough.self, forKey: .elevation).rough != true
        guard holes.count == 9 || holes.count == 18 else { throw CourseError("expected 9 or 18 holes") }
    }
}

public struct Tree: Decodable, Sendable {
    public let spot: Spot, height, radius: Double
    public init(from decoder: Decoder) throws {
        var c = try decoder.unkeyedContainer()
        spot = Spot(try c.decode(Double.self), try c.decode(Double.self)); height = try c.decode(Double.self); radius = try c.decode(Double.self)
    }
}

/// The 3D ground around a course. Pictures only: yardages never use it.
public struct Land: Decodable, Sendable {
    public let ground, around: Grid
    /// Per course id, one outline a hole: the piece cut out as a model.
    public let slabs: [String: [[Spot]?]], edge: Double?
}
public struct Trees: Decodable, Sendable { public let trees: [Tree] }

/// Everything about one course in one file, the way the library sends it.
public struct CoursePack: Decodable, Sendable {
    public let course: Course, ground: Land?, trees: Trees?
    public init(course: Course, ground: Land?, trees: Trees?) { self.course = course; self.ground = ground; self.trees = trees }
    public static func read(_ d: Data) throws -> CoursePack { try JSONDecoder().decode(CoursePack.self, from: d) }
}
