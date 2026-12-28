import Foundation

// Scores, the match against Bogey, and the handicap estimate. From public/core/bogey.js, rounds.js and handicap.js.

public struct Round: Codable, Sendable, Identifiable, Hashable {
    public var id: String, course, courseName: String, day: String
    /// When it started. Milliseconds since 1970, like the web app, so the two can sync later.
    public var at: Double
    public var scores: [Int: Int], pars: [Int], done: Bool, edited: Double
    public init(course: String, name: String, pars: [Int], now: Date = Date(), calendar: Calendar = .current) {
        id = UUID().uuidString.lowercased(); self.course = course; courseName = name; self.pars = pars; scores = [:]; done = false
        at = (now.timeIntervalSince1970 * 1000).rounded(); edited = at
        let c = calendar.dateComponents([.year, .month, .day], from: now); day = "\(c.year!)-\(c.month!)-\(c.day!)"
    }
    public var total: Int { scores.values.reduce(0, +) }
    public var thru: Int { scores.count }
    public var over: Int { total - scores.keys.reduce(0) { $0 + pars[$1 - 1] } }
    public var date: Date { Date(timeIntervalSince1970: at / 1000) }
    /// "+3", "-1" or "Even"
    public var overWords: String { over == 0 ? "Even" : over > 0 ? "+\(over)" : "\(over)" }
}

/// You against Bogey, hole by hole. Par or better wins the hole, a bogey halves it.
public struct BogeyMatch: Sendable, Equatable {
    public let up, played, won, lost: Int, over: Bool
    public static func versus(_ score: Int?, par: Int) -> Int? { score.map { (par + 1 - $0).signum() } }
    public init(_ scores: [Int: Int], pars: [Int]) {
        let h = pars.enumerated().compactMap { Self.versus(scores[$0.offset + 1], par: $0.element) }
        played = h.count; up = h.reduce(0, +); won = h.filter { $0 > 0 }.count; lost = h.filter { $0 < 0 }.count; over = h.count == pars.count
    }
    public var words: String {
        if played == 0 { return "Beat a bogey on any hole to go 1 up" }
        if over { return up > 0 ? "You beat Bogey, \(up) up" : up < 0 ? "Bogey won, \(-up) up" : "All square with Bogey" }
        return up > 0 ? "\(up) up on Bogey" : up < 0 ? "Bogey’s \(-up) up" : "Level with Bogey"
    }
}
public func called(_ v: Int, par: Int) -> String {
    if v == 1 { return "Ace" }
    switch v - par { case -3: return "Albatross"; case -2: return "Eagle"; case -1: return "Birdie"; case 0: return "Par"; case 1: return "Bogey"; case 2: return "Double"; case 3: return "Triple"; default: return v > par ? "+\(v - par)" : "Unreal" }
}

/// An unofficial estimate, never a Handicap Index. Strokes over par, then the average of the better half of your last 20 rounds.
/// Two nine-hole rounds make one result.
public struct Handicap: Sendable, Equatable {
    public let value: Double?, need: Int, rounds: Int
    static func r1(_ v: Double) -> Double { ((v + 2.220446049250313e-16) * 10 + 0.5).rounded(.down) / 10 }
    static func counted(_ s: [Int: Int], _ n: Int) -> ClosedRange<Int>? {
        for r in n == 18 ? [1 ... 18, 1 ... 9, 10 ... 18] : [1 ... n] where r.allSatisfy({ s[$0] != nil }) { return r }
        return nil
    }
    static func estimate(_ all: [Double]) -> Double? {
        let last = all.suffix(20).sorted(); if last.count < 3 { return nil }
        let k = (last.count + 1) / 2; return min(54, r1(last.prefix(k).reduce(0, +) / Double(k)))
    }
    public init(_ rounds: [Round]) {
        var results: [Double] = [], nine: Double?, now: Double?
        for r in rounds.sorted(by: { $0.at < $1.at }) {
            guard let span = Self.counted(r.scores, r.pars.count) else { continue }
            let par = span.reduce(0) { $0 + r.pars[$1 - 1] }, shots = now.map { Int(($0 / 18 + 0.5).rounded(.down)) }
            let adj = span.reduce(0) { $0 + min(r.scores[$1]!, r.pars[$1 - 1] + (shots.map { 2 + max(0, $0) } ?? 5)) } // one blow-up hole can't sink you
            let diff = Double(adj - par)
            if span.count == 18 { results.append(Self.r1(diff)) } else if let n = nine { results.append(Self.r1(n + diff)); nine = nil } else { nine = diff; continue }
            if let e = Self.estimate(results) { now = e }
        }
        value = now; need = max(0, 3 - results.count); self.rounds = min(20, results.count)
    }
    public var words: String { value.map { $0 < 0 ? String(format: "+%.1f", -$0) : String(format: "%.1f", $0) } ?? "–" }
}
