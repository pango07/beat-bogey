import Foundation

/// One course you can save, from the web app's two lists. From public/core/library.js.
public struct Listing: Codable, Sendable, Identifiable, Hashable {
    public let id, name, city: String, lat, lon: Double, pars: [Int], yards: Int
    /// The files that make it up, with the version of each: one for a library course, three for the first 27.
    public let files: [String]
    public let access: String?, lacks: String?
    public let kb: Int
    public var par: Int { pars.reduce(0, +) }
    /// Changes when the course is redrawn.
    public var version: String { files.joined(separator: ",") }

    /// What you go without on this course, in plain words.
    public var missing: [String] {
        var n: [Character: Int] = [:]
        for w in (lacks ?? "").split(separator: " ") { n[w.first!] = Int(w.dropFirst()) ?? 0 }
        func on(_ k: Int) -> String { k == pars.count ? "" : k == 1 ? " on 1 hole" : " on \(k) holes" }
        var out: [String] = []
        if let g = n["g"], g > 0 { out.append("Middle of the green only\(on(g))") }
        if n["h"] != nil { out.append("No green slopes or hills") } else if let s = n["s"], s > 0 { out.append("No green slopes\(on(s))") }
        if let p = n["p"], p > 0 { out.append("Pars are a guess\(on(p))") }
        return out
    }
}

public enum Catalog {
    /// library/catalog.json. Rows are plain lists, to keep a long file short. Leaves out `open`, the courses whose holes you'd have to number.
    public static func library(_ d: Data) throws -> [Listing] {
        guard let j = try JSONSerialization.jsonObject(with: d) as? [String: Any], j["format"] as? String == "golflibrary/1", let rows = j["courses"] as? [[Any]] else { throw CourseError("not a course list") }
        let base = j["base"] as? String ?? ""
        return rows.compactMap { r in
            guard r.count >= 10, let id = r[0] as? String, let name = r[1] as? String, let city = r[2] as? String, let lat = r[3] as? Double, let lon = r[4] as? Double, let pars = r[5] as? String, let v = r[9] as? String else { return nil }
            let p = pars.compactMap(\.wholeNumberValue); guard p.count == 9 || p.count == 18 else { return nil }
            func word(_ i: Int) -> String? { r.count > i ? (r[i] as? String).flatMap { $0.isEmpty ? nil : $0 } : nil }
            return Listing(id: id, name: name, city: city, lat: lat, lon: lon, pars: p, yards: r[6] as? Int ?? 0, files: ["\(base)library/\(id).json?v=\(v)"], access: word(10), lacks: word(11), kb: r[8] as? Int ?? 0)
        }
    }
    /// courses/index.json: the 27 that come with the web app.
    public static func first(_ d: Data) throws -> [Listing] {
        struct Row: Decodable { let id, name, city, scene: String, lat, lon: Double, pars: [Int], yards: Int?, access: String?, v: [String], kb: Int? }
        return try JSONDecoder().decode([Row].self, from: d).filter { $0.v.count == 3 }.map {
            Listing(id: $0.id, name: $0.name, city: $0.city, lat: $0.lat, lon: $0.lon, pars: $0.pars, yards: $0.yards ?? 0,
                    files: ["courses/\($0.id).json?v=\($0.v[0])", "scenes/\($0.scene).json?v=\($0.v[1])", "scenes/\($0.scene)-trees.json?v=\($0.v[2])"], access: $0.access, lacks: nil, kb: $0.kb ?? 0)
        }
    }
}

private let provinces = ["AB": "Alberta", "BC": "British Columbia", "MB": "Manitoba", "NB": "New Brunswick", "NL": "Newfoundland and Labrador", "NS": "Nova Scotia", "NT": "Northwest Territories", "NU": "Nunavut", "ON": "Ontario", "PE": "Prince Edward Island", "QC": "Quebec", "SK": "Saskatchewan", "YT": "Yukon"]
func plain(_ s: String) -> String { s.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "en_US")).lowercased().replacingOccurrences(of: "’", with: "").replacingOccurrences(of: "'", with: "") }

/// Search that's ready before you type: every word has to start some word of the name, the city, the state or the country.
public struct CourseIndex: Sendable {
    public let courses: [Listing]
    private let words: [String]
    public init(_ c: [Listing]) {
        courses = c
        words = c.map { x in
            let r = x.city.components(separatedBy: ", ").last ?? "", more = provinces[r].map { "\($0) Canada" } ?? ""
            return " " + plain("\(x.name) \(x.city) \(more)").components(separatedBy: CharacterSet(charactersIn: " ,.()/&-\t\n")).filter { !$0.isEmpty }.joined(separator: " ")
        }
    }
    /// Nearest first when we know where you are, or else by name.
    public func find(_ text: String, near here: (lat: Double, lon: Double)?, limit: Int = 60) -> [Listing] {
        let want = plain(text).components(separatedBy: CharacterSet(charactersIn: " ,.-\t\n")).filter { !$0.isEmpty }
        let hits = courses.indices.filter { i in want.allSatisfy { words[i].contains(" " + $0) } }.map { courses[$0] }
        guard let here else { return Array(hits.sorted { $0.name < $1.name }.prefix(limit)) }
        return hits.map { ($0, miles(lat: $0.lat, lon: $0.lon, toLat: here.lat, lon: here.lon)) }.sorted { $0.1 != $1.1 ? $0.1 < $1.1 : $0.0.name < $1.0.name }.prefix(limit).map(\.0)
    }
}
