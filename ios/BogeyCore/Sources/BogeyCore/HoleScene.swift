import Foundation

// Everything the 3D view draws for one hole, in course metres. From public/core/scene.js.

/// An outline with a point at least every few metres, so its edge can follow the ground.
func cut(_ ring: [Spot], _ most: Double) -> [Spot] {
    ring.indices.flatMap { i -> [Spot] in
        let a = ring[i], b = ring[(i + 1) % ring.count], n = max(1, Int((a.distance(to: b) / most).rounded(.up)))
        return (0 ..< n).map { a.toward(b, Double($0) / Double(n)) }
    }
}
/// Fairways the line of play runs through for more than 25 m.
public func ownFairways(_ h: Hole, _ fairways: [[Spot]]) -> [Int] {
    let line = stride(from: 0, to: h.length, by: 8).map { point(on: h.line, at: $0) }
    return fairways.indices.filter { i in line.filter { inside($0, fairways[i]) }.count * 8 > 25 }
}
/// Metres from any spot to the line of play.
public func offLine(_ p: Spot, _ line: [Spot]) -> Double { zip(line, line.dropFirst()).map { nearestOnSegment(p, $0, $1).distance }.min() ?? .infinity }

public struct HoleScene: Sendable {
    public let hole: Hole
    /// Fine ground under the hole, and the piece cut out as a model.
    public let ground: Grid, slab: [Spot], trees: [Tree]
    public let own, fairways, greens, otherTees, bunkers, water, scrub, paths, streams, range: [[Spot]]

    public init?(_ pack: CoursePack, hole n: Int) {
        let c = pack.course, h = c.holes[n - 1], F = c.features, margin = 85.0
        guard let land = pack.ground, let slabs = land.slabs[c.id], slabs.indices.contains(n - 1), let ring = slabs[n - 1], ring.count > 2 else { return nil }
        let raw = land.edge.map { cut(ring, $0) } ?? ring
        var g = land.ground.cropped(Box(h.line + h.green.poly).grown(margin)); HoleScene.soften(&g)
        let view = Box(x0: g.x0, y0: g.y0, x1: g.x1, y1: g.y1).grown(30)
        func near(_ l: [[Spot]]) -> [[Spot]] { l.filter { Box($0).touches(view) } }
        let mine = ownFairways(h, F.fairways), others = c.holes.filter { $0.n != n }
        hole = h; slab = raw; trees = (pack.trees?.trees ?? []).filter { inside($0.spot, raw) }
        own = mine.map { F.fairways[$0] }; fairways = near(F.fairways.indices.filter { !mine.contains($0) }.map { F.fairways[$0] })
        greens = near(F.greens + others.map(\.green.poly)); otherTees = near(others.flatMap { $0.tees.map(\.poly) })
        bunkers = near(F.bunkers); water = near(F.water.map(\.poly)); scrub = near(F.scrub); paths = near(F.paths); streams = near(F.streams); range = near(F.range)
        ground = g
    }
    /// Rounds off banks too steep for the grid, which otherwise draw as saw teeth.
    static func soften(_ g: inout Grid) {
        let nx = g.nx, ny = g.ny, most = Float(g.step * 0.7)
        guard nx > 2, ny > 2 else { return }
        for _ in 0 ..< 3 {
            let a = g.z
            for j in 1 ..< ny - 1 { for i in 1 ..< nx - 1 {
                let k = j * nx + i, l = min(a[k - 1], a[k + 1], a[k - nx], a[k + nx]), h = max(a[k - 1], a[k + 1], a[k - nx], a[k + nx])
                if h - l > most { g.z[k] = (a[k] * 2 + a[k - 1] + a[k + 1] + a[k - nx] + a[k + nx]) / 6 }
            } }
        }
    }
}
