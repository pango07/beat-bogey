import Foundation

/// Decides which hole you're on from a stream of positions. Slow to change its mind on purpose:
/// a ball in the next fairway must not flip the screen. From public/core/autohole.js.
public struct AutoHole: Sendable {
    static let onTee = 10.0, lost = 110.0, dwell = 25.0
    let holes: [Hole]
    public private(set) var n: Int?
    /// They've been on this hole's green.
    public private(set) var finished = false
    private var pending: (n: Int, since: Double)?
    public init(_ holes: [Hole]) { self.holes = holes }

    static func teeDistance(_ p: Spot, _ h: Hole) -> Double { min(h.tees.map { distance(p, toOutline: $0.poly) }.min() ?? .infinity, p.distance(to: h.line[0])) }
    static func holeDistance(_ p: Spot, _ h: Hole) -> Double { locate(p, on: h.line).distance }
    public static func nearest(_ p: Spot, _ holes: [Hole]) -> Int {
        var best = (n: 1, d: Double.infinity)
        for h in holes { let t = teeDistance(p, h), d = t < onTee ? t - 100 : holeDistance(p, h); if d < best.d { best = (h.n, d) } }
        return best.n
    }
    /// The player went to a hole by hand: stay there until they finish it or clearly walk onto another tee.
    public mutating func choose(_ k: Int) { n = k; finished = false; pending = nil }

    /// The hole for this position. time in seconds.
    @discardableResult public mutating func update(_ p: Spot, time: Double) -> Int {
        guard let now = n else { let k = Self.nearest(p, holes); n = k; return k }
        let cur = holes[now - 1], next = now % holes.count + 1, green = distance(p, toOutline: cur.green.poly)
        if green < 6 { finished = true; pending = nil; return now }
        var want: Int?
        if Self.teeDistance(p, cur) > Self.onTee {
            var best: (n: Int, d: Double)?
            for h in holes where h.n != now { let d = Self.teeDistance(p, h) - (h.n == next ? 6 : 0); if d < Self.onTee, d < best?.d ?? .infinity { best = (h.n, d) } }
            if let best { want = best.n }
            else if Self.holeDistance(p, cur) > Self.lost { let k = Self.nearest(p, holes); if k != now, Self.holeDistance(p, holes[k - 1]) < Self.lost / 2 { want = k } }
        }
        if let w = want, !finished, Self.teeDistance(p, holes[w - 1]) > 3, green < 25 { want = nil } // walking up past the next tee isn't being on it
        guard let w = want else { pending = nil; return now }
        if finished && w == next { choose(w); return w }
        if pending?.n != w { pending = (w, time) }
        else if let q = pending, time - q.since >= (Self.holeDistance(p, cur) < 20 ? 3 : 1) * Self.dwell { choose(w); return w }
        return now
    }
}
