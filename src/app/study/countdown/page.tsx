"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { EXAM_PREP_CTA } from "@/lib/marketing-copy";

const CAMBRIDGE = "https://www.cambridgeinternational.org/exam-administration/cambridge-exams-officers-guide/phase-1-preparation/timetabling-exams/exam-timetables/";
const RETIRED_EXAM = "edexcel-jan-2027";
const PAST_EXAM = "igcse-on-2026";
const EXAMS = [
  { id: "igcse-mj-2027", name: "Cambridge IGCSE / O Level", session: "May/June 2027", board: "Cambridge", timetable: CAMBRIDGE },
  { id: PAST_EXAM, name: "Cambridge IGCSE / O Level", session: "Oct/Nov 2026 (past series)", board: "Cambridge", timetable: CAMBRIDGE },
  { id: "alevel-mj-2027", name: "Cambridge International AS & A Level", session: "May/June 2027", board: "Cambridge", timetable: CAMBRIDGE },
  { id: "aqa-mj-2027", name: "AQA GCSE", session: "May/June 2027", board: "AQA", timetable: "https://www.aqa.org.uk/exams-administration/dates-and-timetables" },
  { id: "fbise-2027", name: "FBISE SSC / HSSC", session: "Annual 2027", board: "FBISE", timetable: "https://www.fbise.edu.pk/" },
  { id: "matric-2027", name: "Pakistan Matric Annual", session: "Annual 2027", board: "Pakistan Boards", timetable: null },
];

function paperDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00Z");
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

// Read fresh browser storage before each edit, never write stale full maps on render.
function readSavedExams(fallback = new Set<string>()): Set<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem("myExams") || "[]");
    if (Array.isArray(saved)) return new Set(saved.filter((id): id is string => typeof id === "string"));
  } catch {}
  return new Set(fallback);
}

function readSavedDates(fallback: Record<string, string> = {}): Record<string, string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem("myExamDates") || "{}");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      return Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === "string" && !!paperDate(entry[1])));
    }
  } catch {}
  return { ...fallback };
}

const TIPS = [
  "Start each study session with a 5-minute review of yesterday's notes.",
  "Use past papers under timed conditions — it's the #1 predictor of exam success.",
  "Take a 10-minute break every 50 minutes to stay sharp.",
  "Teach a concept to a friend: if you can explain it, you truly know it.",
  "Prioritise weak topics first when you're freshest in the morning.",
  "Create a colour-coded revision timetable and stick it where you can see it.",
  "Sleep is your secret weapon — aim for 8 hours before exam day.",
];

function ExamCard({
  exam,
  myExams,
  onToggle,
  date,
  onDateChange,
  calendarToday,
}: {
  exam: (typeof EXAMS)[number];
  myExams: Set<string>;
  onToggle: (id: string) => void;
  date: string;
  onDateChange: (id: string, value: string) => void;
  calendarToday: number;
}) {
  const tracked = myExams.has(exam.id);
  const confirmed = paperDate(date);
  const days = confirmed ? (confirmed.getTime() - calendarToday) / 86_400_000 : null;

  return (
    <div
      className="panel"
      style={{
        border: tracked ? "2px solid var(--brand)" : undefined,
        position: "relative",
      }}
    >
      {tracked && (
        <span
          style={{
            position: "absolute",
            top: 0,
            right: "1rem",
            background: "var(--brand)",
            color: "#fff",
            fontSize: "0.65rem",
            fontWeight: 700,
            letterSpacing: "0.06em",
            padding: "0.15em 0.65em",
            borderRadius: "0 0 var(--radius-sm) var(--radius-sm)",
            textTransform: "uppercase",
          }}
        >
          Tracking
        </span>
      )}
      <div style={{ marginBottom: "0.5rem" }}>
        <span
          style={{
            fontSize: "0.7rem",
            fontWeight: 700,
            background: "var(--paper-deep)",
            color: "var(--muted)",
            borderRadius: "999px",
            padding: "0.15em 0.65em",
            textTransform: "uppercase",
            letterSpacing: "0.05em",
          }}
        >
          {exam.board}
        </span>
      </div>
      <h3 style={{ margin: "0 0 0.15rem", fontSize: "1rem", fontWeight: 700 }}>
        {exam.name}
      </h3>
      <p style={{ margin: "0 0 0.75rem", color: "var(--muted)", fontSize: "0.85rem" }}>
        {exam.session}
      </p>
      {exam.timetable && (
        <p style={{ margin: "0 0 0.75rem", fontSize: "0.85rem" }}>
          <a href={exam.timetable} style={{ color: "var(--brand)" }}>
            {exam.board === "Cambridge" ? "Official timetables by administrative zone" : exam.board === "FBISE" ? "FBISE official website" : "Official AQA timetables"}
          </a>
          {exam.board === "Cambridge" && exam.id !== PAST_EXAM && (
            <> · <a href="https://www.cambridgeinternational.org/Images/766282-june-2027-zone-4-timetable.pdf" style={{ color: "var(--brand)" }}>June 2027 Zone 4 (PDF)</a></>
          )}
        </p>
      )}
      {tracked && exam.id !== PAST_EXAM && (
        <div style={{ marginBottom: "0.75rem" }}>
          <label style={{ display: "block", fontSize: "0.85rem" }}>
            Your exam date
            <input type="date" value={date} onChange={(e) => onDateChange(exam.id, e.currentTarget.value)}
              style={{ display: "block", marginTop: "0.25rem", maxWidth: "100%" }} />
          </label>
          <p style={{ margin: "0.4rem 0 0", fontSize: "0.85rem" }}>
            {days === null ? "Use the date on your statement of entry or confirmed by your exam centre."
              : days < 0 ? "Your entered date has passed."
              : days === 0 ? "Your entered exam date is today."
              : `${days} day${days === 1 ? "" : "s"} until your entered exam date.`}
          </p>
        </div>
      )}
      <button
        onClick={() => onToggle(exam.id)}
        style={{
          background: tracked ? "transparent" : "var(--brand)",
          color: tracked ? "var(--brand)" : "#fff",
          border: "1.5px solid var(--brand)",
          borderRadius: "var(--radius-sm)",
          padding: "0.35em 0.9em",
          fontSize: "0.82rem",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        {tracked ? "Remove from My Exams" : "Add to My Exams"}
      </button>
    </div>
  );
}

export default function CountdownPage() {
  const [myExams, setMyExams] = useState<Set<string>>(new Set());
  const [dates, setDates] = useState<Record<string, string>>({});
  const [today, setToday] = useState(0);
  const [tipIndex, setTipIndex] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const updateToday = () => {
      const now = new Date();
      setToday(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    };
    // Load browser-only choices after hydration, before enabling persistence.
    const load = window.setTimeout(() => {
      setMyExams(readSavedExams());
      setDates(readSavedDates());
      updateToday();
      setTipIndex(Math.floor(Math.random() * TIPS.length));
      setMounted(true);
    }, 0);
    const sync = (event: StorageEvent) => {
      if (event.storageArea !== localStorage) return;
      if (event.key === "myExams" || event.key === null) setMyExams(readSavedExams());
      if (event.key === "myExamDates" || event.key === null) setDates(readSavedDates());
    };
    window.addEventListener("storage", sync);
    const timer = window.setInterval(updateToday, 30_000);
    return () => {
      window.clearTimeout(load);
      window.clearInterval(timer);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const changeDate = useCallback((id: string, value: string) => {
    if (value !== "" && !paperDate(value)) return;
    const next = readSavedDates(dates);
    if (value === "") delete next[id];
    else next[id] = value;
    try { localStorage.setItem("myExamDates", JSON.stringify(next)); } catch {}
    setDates(next);
  }, [dates]);

  const toggleExam = useCallback((id: string) => {
    // Apply the intent of the visible control to the latest shared selection.
    const next = readSavedExams(myExams);
    if (myExams.has(id)) next.delete(id);
    else next.add(id);
    try { localStorage.setItem("myExams", JSON.stringify([...next])); } catch {}
    setMyExams(next);
  }, [myExams]);

  const myExamList = EXAMS.filter((e) => myExams.has(e.id));
  const allOtherExams = EXAMS.filter((e) => e.id !== PAST_EXAM && !myExams.has(e.id));

  if (!mounted) return null;

  return (
    <div className="page">
      <div className="container" style={{ maxWidth: 860 }}>
        <div style={{ marginBottom: "0.5rem" }}>
          <Link href="/dashboard/student" style={{ color: "var(--brand)", fontSize: "0.9rem" }}>
            ← Dashboard
          </Link>
        </div>
        <h1 className="page-title">Exam Countdown ⏳</h1>
        <p style={{ color: "var(--muted)", marginTop: 0, marginBottom: "2rem" }}>
          Track the dates confirmed by your exam centre. Choose a qualification below, then enter
          your own exam date. Your choices are stored only in this browser.
        </p>

        <p style={{ color: "var(--muted)", fontSize: "0.9rem", marginTop: "-1rem", marginBottom: "1.5rem" }}>
          Pearson Edexcel International GCSE:{" "}
          <a href="https://qualifications.pearson.com/en/support/support-topics/exams/exam-timetables.html" style={{ color: "var(--brand)", textDecoration: "underline" }}>official Summer and November 2027 timetables</a>.
          {" "}Confirm your subject, paper and session with your exam centre. International Advanced Level has separate timetables.
        </p>

        {myExams.has(RETIRED_EXAM) && (
          <section className="panel" style={{ marginBottom: "1.5rem" }} aria-label="Update to your saved exams">
            <p style={{ marginTop: 0 }}>Pearson no longer offers a January International GCSE series. The January 2027 selection is retired. If you are taking Pearson International GCSE, check the Summer or November timetable in the <a href="https://qualifications.pearson.com/en/support/support-topics/exams/exam-timetables.html" style={{ color: "var(--brand)", textDecoration: "underline" }}>official Pearson exam timetables</a> and confirm your exact papers and times with your exam centre. International Advanced Level has separate timetables.</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleExam(RETIRED_EXAM)}>
              Dismiss notice
            </button>
          </section>
        )}

        {myExamList.length > 0 && (
          <section style={{ marginBottom: "2.5rem" }}>
            <h2 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "1rem" }}>
              📌 My Exams
            </h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                gap: "1rem",
              }}
            >
              {myExamList.map((exam) => (
                <ExamCard key={exam.id} exam={exam} myExams={myExams} onToggle={toggleExam}
                  date={dates[exam.id] || ""} onDateChange={changeDate} calendarToday={today} />
              ))}
            </div>
          </section>
        )}

        <section style={{ marginBottom: "2.5rem" }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "1rem" }}>
            Browse Exam Sessions
          </h2>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
              gap: "1rem",
            }}
          >
            {allOtherExams.map((exam) => (
              <ExamCard key={exam.id} exam={exam} myExams={myExams} onToggle={toggleExam}
                  date={dates[exam.id] || ""} onDateChange={changeDate} calendarToday={today} />
            ))}
            {allOtherExams.length === 0 && (
              <p style={{ color: "var(--muted)", fontSize: "0.9rem" }}>
                You&apos;re tracking all available sessions!
              </p>
            )}
          </div>
        </section>

        <section className="panel exam-prep-cta">
          <h2 style={{ fontSize: "1rem", fontWeight: 700, margin: "0 0 0.5rem" }}>
            Exam prep bundle
          </h2>
          <p style={{ margin: "0 0 0.85rem", fontSize: "0.95rem" }}>{EXAM_PREP_CTA}</p>
          <div style={{ display: "flex", gap: "0.65rem", flexWrap: "wrap" }}>
            <Link href="/pricing?plan=STUDENT_PASS" className="btn btn-sm">
              Student Pass
            </Link>
            <Link href="/past-papers" className="btn btn-secondary btn-sm">
              Past papers
            </Link>
            <Link href="/search" className="btn btn-secondary btn-sm">
              Find tutors
            </Link>
          </div>
        </section>

        {/* Study tips */}
        <section className="panel" style={{ borderLeft: "4px solid var(--brand)" }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, margin: "0 0 0.5rem" }}>
            💡 Study Tip
          </h2>
          <p style={{ margin: "0 0 0.75rem", fontSize: "0.95rem" }}>{TIPS[tipIndex]}</p>
          <button
            onClick={() => setTipIndex((i) => (i + 1) % TIPS.length)}
            style={{
              background: "transparent",
              border: "1px solid var(--brand)",
              color: "var(--brand)",
              borderRadius: "var(--radius-sm)",
              padding: "0.3em 0.8em",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Next tip →
          </button>
        </section>

        <div style={{ marginTop: "2rem", display: "flex", gap: "1rem", flexWrap: "wrap" }}>
          <Link
            href="/study/progress"
            style={{
              background: "var(--brand)",
              color: "#fff",
              borderRadius: "var(--radius-sm)",
              padding: "0.5em 1.2em",
              fontWeight: 600,
              fontSize: "0.9rem",
            }}
          >
            My Study Log →
          </Link>
          <Link
            href="/assistant"
            style={{
              border: "1.5px solid var(--brand)",
              color: "var(--brand)",
              borderRadius: "var(--radius-sm)",
              padding: "0.5em 1.2em",
              fontWeight: 600,
              fontSize: "0.9rem",
            }}
          >
            AI Study Assistant →
          </Link>
        </div>
      </div>
    </div>
  );
}
