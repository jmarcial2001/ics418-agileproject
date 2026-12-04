// Turns the registrar's class report (CSV rows, or rows read from an Excel sheet) into one clean
// record per class section. No Firebase and no DOM in here, so it can be tested on its own.
//
// Usage:  const { sections, report } = normalizeClassRows(rows);
//   rows = array of objects keyed by the report's column headers.
//   parseCSV(text) gives you those rows from a .csv file.

const HEADERS = {
    subject: "Course Name", number: "Course Number", title: "Course Description", crn: "CRN",
    from: "Section Start Date", to: "Section End Date", days: "Days", begin: "Begin Time",
    end: "End Time", room: "Room/Location", first: "Instructor First Name",
    last: "Instructor Last Name", method: "Instructional Method"
};
// These must be in the file; the rest are nice to have.
const REQUIRED = ["subject", "number", "crn", "days", "begin", "end", "room"];

// The report uses R for Thursday, S for Saturday, U for Sunday. The kiosk uses Th, Sa, Su.
const DAY_NAMES = { M: "M", T: "T", W: "W", R: "Th", F: "F", S: "Sa", U: "Su" };

// ---------- CSV ----------
export function parseCSV(text) {
    const rows = [];
    let row = [], field = "", quoted = false;
    text = String(text).replace(/^﻿/, "");
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (quoted) {
            if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
            else if (ch === '"') quoted = false;
            else field += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ",") { row.push(field); field = ""; }
        else if (ch === "\n" || ch === "\r") {
            if (ch === "\r" && text[i + 1] === "\n") i++;
            row.push(field); field = "";
            if (row.some((c) => c.trim() !== "")) rows.push(row);
            row = [];
        } else field += ch;
    }
    row.push(field);
    if (row.some((c) => c.trim() !== "")) rows.push(row);
    if (!rows.length) return [];
    const head = rows[0].map((h) => h.trim());
    return rows.slice(1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

// ---------- small field cleaners ----------
const clean = (v) => String(v ?? "").trim();
const pad2 = (n) => String(n).padStart(2, "0");

// "800", "1330", "8:00", "08:00", "8:00 AM", "1:30 PM" -> "08:00" / "13:30". "TBA" or blank -> null.
function cleanTime(v) {
    const m = clean(v).toUpperCase().match(/^(\d{1,2}):?(\d{2})(?::\d{2})?\s*([AP])?\.?M?\.?$/);
    if (!m) return null;
    let h = Number(m[1]);
    const min = Number(m[2]);
    if (m[3]) {
        if (m[3] === "P" && h < 12) h += 12;
        if (m[3] === "A" && h === 12) h = 0;
    }
    return h > 23 || min > 59 ? null : `${pad2(h)}:${pad2(min)}`;
}

function cleanDays(v) {
    return [...clean(v).toUpperCase()].map((c) => DAY_NAMES[c]).filter(Boolean);
}

// "1/11/2027", "1/11/27" or "2027-01-11" -> "2027-01-11"
function cleanDate(v) {
    const t = clean(v);
    let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
    if (m) return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${pad2(m[1])}-${pad2(m[2])}`;
    m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

function cleanMethod(v) {
    const m = clean(v).toLowerCase();
    if (!m) return null;
    if (m.startsWith("hybrid")) return "hybrid";
    if (m.includes("cable")) return "cable";
    if (m.startsWith("distance")) return "online";
    if (m.startsWith("in person")) return "in-person";
    return m;
}

// "KLMA 206A" -> {building:"KLMA", room:"206A"}; "ONLINE ASYNC" -> online; blank -> nothing yet.
function cleanPlace(v) {
    const p = clean(v);
    if (!p) return { building: null, room: null, online: false };
    const [first, ...rest] = p.split(/\s+/);
    if (first.toUpperCase() === "ONLINE") return { building: null, room: null, online: true };
    return { building: first.toUpperCase(), room: rest.join(" ") || null, online: false };
}

// Excel turns a course number like 257E8 into 2.57E+10. Undo it: 2.57E+10 -> 257E8.
function repairSciNotation(num) {
    const m = clean(num).match(/^(\d)\.(\d+)E\+(\d+)$/i);
    if (!m) return null;
    const digits = m[1] + m[2];
    const exp = Number(m[3]) - m[2].length;
    return exp >= 0 ? `${digits}E${exp}` : null;
}

// ---------- main ----------
export function normalizeClassRows(rows) {
    const report = { rows: rows.length, sections: 0, repairs: [], warnings: [], skipped: 0, missingHeaders: [] };

    // Find each column by its header, ignoring capitalization and stray spaces.
    const byLower = new Map(Object.keys(rows[0] || {}).map((h) => [h.trim().toLowerCase(), h]));
    const col = Object.fromEntries(Object.entries(HEADERS).map(([k, name]) => [k, byLower.get(name.toLowerCase())]));
    report.missingHeaders = REQUIRED.filter((k) => !col[k]).map((k) => HEADERS[k]);
    if (report.missingHeaders.length) return { sections: [], report };
    const get = (r, k) => (col[k] ? r[col[k]] : "");

    // Every course number in this report ends in an extra "8". Strip it only if that holds for the whole
    // file, so a future report without the extra digit is never damaged.
    let numbers = rows.map((r) => {
        const fixed = repairSciNotation(get(r, "number"));
        if (fixed) report.repairs.push(`CRN ${clean(get(r, "crn")).slice(0, 5)}: course number ${clean(get(r, "number"))} repaired to ${fixed}`);
        return fixed || clean(get(r, "number"));
    });
    const stripEight = numbers.length > 0 && numbers.every((n) => /^.+8$/.test(n));
    if (stripEight) numbers = numbers.map((n) => n.slice(0, -1));
    else report.warnings.push("Course numbers don't all end in 8, so they were left as they are.");

    const byCrn = new Map();
    rows.forEach((r, i) => {
        const crn = (clean(get(r, "crn")).match(/\d{5}/) || [])[0];
        if (!crn) { report.skipped++; return; }
        const place = cleanPlace(get(r, "room"));
        const meeting = {
            days: cleanDays(get(r, "days")), start: cleanTime(get(r, "begin")), end: cleanTime(get(r, "end")),
            building: place.building, room: place.room, online: place.online
        };
        let s = byCrn.get(crn);
        if (!s) {
            s = {
                crn, subject: clean(get(r, "subject")), number: numbers[i], title: clean(get(r, "title")),
                instructor: [clean(get(r, "first")), clean(get(r, "last"))].filter(Boolean).join(" "),
                method: cleanMethod(get(r, "method")), from: cleanDate(get(r, "from")), to: cleanDate(get(r, "to")),
                crosslisted: /xlst/i.test(clean(get(r, "crn"))), meetings: []
            };
            byCrn.set(crn, s);
        }
        const key = JSON.stringify(meeting);
        if (!s.meetings.some((m) => JSON.stringify(m) === key)) s.meetings.push(meeting);
    });

    const sections = [...byCrn.values()];
    report.sections = sections.length;
    return { sections, report };
}