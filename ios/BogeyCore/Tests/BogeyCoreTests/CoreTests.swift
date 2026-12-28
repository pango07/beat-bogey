import XCTest
@testable import BogeyCore

/// The Swift golf against the web app's: the same course files, the same positions, the same answers.
final class CoreTests: XCTestCase {
    static let root: URL = { var u = URL(fileURLWithPath: #filePath); for _ in 0 ..< 5 { u.deleteLastPathComponent() }; return u }()
    static func file(_ p: String) throws -> Data { try Data(contentsOf: root.appending(path: p)) }
    static func pack(_ id: String) throws -> CoursePack {
        let course = try JSONDecoder().decode(Course.self, from: file("public/courses/\(id).json"))
        let row = try Catalog.first(file("public/courses/index.json")).first { $0.id == id }!, at = row.files.map { "public/" + $0.components(separatedBy: "?")[0] }
        return CoursePack(course: course, ground: try JSONDecoder().decode(Land.self, from: file(at[1])), trees: try JSONDecoder().decode(Trees.self, from: file(at[2])))
    }
    struct Golden: Decodable {
        struct Hz: Decodable { let kind, side: String, reach, carry: Double; init(from d: Decoder) throws { var c = try d.unkeyedContainer(); kind = try c.decode(String.self); side = try c.decode(String.self); reach = try c.decode(Double.self); carry = try c.decode(Double.self) } }
        struct At: Decodable { let hole: Int, at: Spot, front: Double?, center: Double, back: Double?, climb, wind: Double, hazards: [Hz] }
        struct G: Decodable { let hole: Int, percent: Double, downhill: Spot, length, climb, cross: Double }
        struct S: Decodable { let hole, nx, ny, slab, own, fairways, bunkers, water: Int, mean: Double }
        struct C: Decodable { let id: String, spots: [At], greens: [G], walk: [[Double]], scenes: [S] }
        struct R: Decodable { let id: String, at: Double, scores: [String: Int] }
        struct L: Decodable { let value: Double?, need, up, played: Int, tell: String }
        let courses: [C], pars: [Int], rounds: [R], ladder: [L]
    }
    static let golden = try! JSONDecoder().decode(Golden.self, from: Data(contentsOf: Bundle.module.url(forResource: "golden", withExtension: "json", subdirectory: "Golden")!))

    func testYardagesAgainstTrueGeodesics() throws { // test/vectors.json: 1,339 positions worked out with a mapping library
        struct V: Decodable { struct C: Decodable { let course: String, hole: Int, lat, lon: Double, front: Double?, center: Double, back: Double? }; let cases: [C] }
        let v = try JSONDecoder().decode(V.self, from: Self.file("test/vectors.json")).cases
        var packs: [String: Course] = [:], worst = 0.0, n = 0
        for c in v {
            guard FileManager.default.fileExists(atPath: Self.root.appending(path: "public/courses/\(c.course).json").path) else { continue }
            let p = try packs[c.course] ?? JSONDecoder().decode(Course.self, from: Self.file("public/courses/\(c.course).json")); packs[c.course] = p
            let d = distances(from: p.origin.spot(lat: c.lat, lon: c.lon), to: p.holes[c.hole - 1].green)
            if d.onGreen { continue }
            for (a, b) in [(d.front, c.front), (d.center, c.center), (d.back, c.back)] { if let a, let b { worst = max(worst, abs(a - b)); n += 1 } }
        }
        print("checked \(n) distances on \(packs.count) courses, worst \(worst / metresPerYard) yards")
        XCTAssertGreaterThan(n, 2000); XCTAssertLessThan(worst / metresPerYard, 0.5)
    }
    func testEverySpotMatchesTheWebApp() throws {
        var n = 0
        for g in Self.golden.courses {
            let c = try Self.pack(g.id).course
            for s in g.spots {
                let h = c.holes[s.hole - 1], d = distances(from: s.at, to: h.green), tag = "\(g.id) \(s.hole)"
                XCTAssertEqual(d.center, s.center, accuracy: 1e-4, tag); XCTAssertEqual(d.front ?? -1, s.front ?? -1, accuracy: 1e-4, tag); XCTAssertEqual(d.back ?? -1, s.back ?? -1, accuracy: 1e-4, tag)
                let p = plays(from: s.at, to: h.green.center, on: c, wind: Wind(speed: 12, from: 250))
                XCTAssertEqual(p.climb, s.climb, accuracy: 1e-3, tag); XCTAssertEqual(p.wind, s.wind, accuracy: 1e-4, tag)
                let z = distances(from: s.at, on: h, to: hazards(on: h, c.features, holes: c.holes))
                XCTAssertEqual(z.map { "\($0.kind.rawValue) \($0.side.rawValue)" }, s.hazards.map { "\($0.kind) \($0.side)" }, tag)
                for (a, b) in zip(z, s.hazards) { XCTAssertEqual(a.reach, b.reach, accuracy: 1e-3, tag); XCTAssertEqual(a.carry, b.carry, accuracy: 1e-3, tag); n += 1 }
            }
            for s in g.greens {
                let h = c.holes[s.hole - 1], m = try XCTUnwrap(slope(h.green.grid!, at: h.green.center)), p = putt(h.green.grid!, ball: h.green.poly[0], pin: h.green.center)
                XCTAssertEqual(m.percent, s.percent, accuracy: 1e-2); XCTAssertEqual(m.downhill.x, s.downhill.x, accuracy: 1e-2); XCTAssertEqual(p.length, s.length, accuracy: 1e-4); XCTAssertEqual(p.climb, s.climb, accuracy: 1e-2); XCTAssertEqual(p.cross, s.cross, accuracy: 1e-1)
            }
        }
        XCTAssertGreaterThan(n, 300)
    }
    func testAutoHoleFollowsTheSameWalk() throws {
        for g in Self.golden.courses {
            var a = AutoHole(try Self.pack(g.id).course.holes), wrong = 0
            for w in g.walk where a.update(Spot(w[0], w[1]), time: w[2]) != Int(w[3]) { wrong += 1 }
            XCTAssertEqual(wrong, 0, g.id)
        }
    }
    func testSceneMatches() throws {
        for g in Self.golden.courses {
            let p = try Self.pack(g.id)
            for s in g.scenes {
                let h = try XCTUnwrap(HoleScene(p, hole: s.hole)), mean = h.ground.z.reduce(0.0) { $0 + Double($1) } / Double(h.ground.z.count)
                XCTAssertEqual([h.ground.nx, h.ground.ny, h.slab.count, h.own.count, h.bunkers.count, h.water.count], [s.nx, s.ny, s.slab, s.own, s.bunkers, s.water], "\(g.id) \(s.hole)")
                XCTAssertEqual(mean, s.mean, accuracy: 1e-2)
            }
        }
    }
    func testBogeyAndHandicap() {
        let g = Self.golden; var rounds: [Round] = []
        for (r, l) in zip(g.rounds, g.ladder) {
            var x = Round(course: "x", name: "X", pars: g.pars); x.id = r.id; x.at = r.at; x.scores = Dictionary(uniqueKeysWithValues: r.scores.map { (Int($0)!, $1) }); rounds.append(x)
            let h = Handicap(rounds), m = BogeyMatch(x.scores, pars: g.pars)
            XCTAssertEqual(h.value ?? -99, l.value ?? -99, accuracy: 1e-9); XCTAssertEqual(h.need, l.need); XCTAssertEqual(m.up, l.up); XCTAssertEqual(m.played, l.played); XCTAssertEqual(m.words, l.tell)
        }
        XCTAssertEqual(called(3, par: 4), "Birdie"); XCTAssertEqual(called(1, par: 3), "Ace"); XCTAssertEqual(called(9, par: 4), "+5")
    }
    func testRoundSurvivesSaving() throws {
        var r = Round(course: "oak-creek", name: "Oak Creek", pars: [4, 3, 5, 4, 4, 3, 4, 5, 4]); r.scores[2] = 4; r.scores[9] = 5
        XCTAssertEqual(try JSONDecoder().decode(Round.self, from: JSONEncoder().encode(r)), r); XCTAssertEqual(r.over, 2); XCTAssertEqual(r.overWords, "+2")
    }
    func testCatalogAndSearch() throws {
        let json = #"{"format":"golflibrary/1","base":"","courses":[["akarana-golf-course-nzl","Akarana Golf Course","Auckland, New Zealand",-36.918,174.74,"543434434535444344",6113,"2016-2024",88,"abcd1234"],["st-x","St. Andrew’s Links","Guelph, ON",43.5,-80.2,"444444444",3000,"",90,"ffff0000","Private","g3 p9"]],"open":[["zz","Not numbered","X, CA",1,2,"444444444",3000,"",9,"1","","n"]]}"#
        let l = try Catalog.library(Data(json.utf8)); XCTAssertEqual(l.count, 2); XCTAssertEqual(l[0].par, 70); XCTAssertEqual(l[0].files, ["library/akarana-golf-course-nzl.json?v=abcd1234"]); XCTAssertEqual(l[1].access, "Private")
        XCTAssertEqual(l[1].missing, ["Middle of the green only on 3 holes", "Pars are a guess"])
        let x = CourseIndex(l); XCTAssertEqual(x.find("st andrews ontario", near: nil).map(\.id), ["st-x"]); XCTAssertEqual(x.find("akar", near: nil).count, 1); XCTAssertEqual(x.find("rana", near: nil).count, 0)
        XCTAssertEqual(x.find("", near: (43, -80)).first?.id, "st-x")
        XCTAssertEqual(try Catalog.first(Self.file("public/courses/index.json")).count, 27)
    }
    func testAWalkedRoundTakesNoTimeToSpeakOf() throws { // a fix a second has to be nothing for a phone
        let c = try Self.pack("oak-creek").course, h = c.holes[0], z = hazards(on: h, c.features, holes: c.holes), t = Date()
        for i in 0 ..< 500 { let p = point(on: h.line, at: Double(i) / 500 * h.length); _ = distances(from: p, to: h.green); _ = distances(from: p, on: h, to: z) }
        XCTAssertLessThan(Date().timeIntervalSince(t), 5)
    }
}
