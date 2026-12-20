import Link from "next/link";
import { headers } from "next/headers";
import { JsonLd } from "@/components/JsonLd";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatPaperDownloadFee } from "@/lib/currency";
import { getVisitorCurrency } from "@/lib/visitor-currency";
import { SubjectHubTabs } from "@/components/SubjectHubTabs";
import { PastPaperTutorCta } from "@/components/PastPaperTutorCta";
import { resolvePastPaperTutorIntent } from "@/lib/past-paper-tutor-search";
import { SubjectStudyHubLinks } from "@/components/SubjectStudyHubLinks";
import { ValuePropStrip } from "@/components/ValuePropStrip";
import { PastPaperBuyButton } from "@/components/PastPaperBuyButton";
import { PastPaperQuotaBanner } from "@/components/PastPaperQuotaBanner";
import { PastPaperSearchForm } from "@/components/PastPaperSearchForm";
import { PastPaperResultList } from "@/components/PastPaperResultList";
import { PaginationNav } from "@/components/PaginationNav";
import { canDownloadPastPaper } from "@/lib/plan-limits";
import {
  PAST_PAPER_YEARS,
  getPastPaperFeePkr,
  papersForSubjectYear,
  pastPaperBoards,
  pastPaperSubjects,
} from "@/lib/past-papers";
import { curriculumCountries } from "@/lib/curriculum";
import {
  buildPastPaperFilterTree,
  curriculumBoardsForCountry,
  curriculumLevelsForBoard,
  curriculumSubjectsFor,
  PAST_PAPER_PAGE_SIZE,
  resolvePastPaperBoard,
  seoBoardSlug,
  subjectSeoSlug,
} from "@/lib/past-papers/browse";
import {
  hasPublicPaperSearchFilters,
  mergePublicPaperFilters,
  parsePastPaperQuery,
  searchPublicPastPapers,
} from "@/lib/past-papers/public-search";
import { documentTypeLabel } from "@/lib/past-papers/stored-filename";
import { paperHasFile, publicAvailabilityWhere } from "@/lib/past-papers/availability";
import { DOCUMENT_TYPE_LABELS } from "@/lib/past-papers/constants";
import { slugify } from "@/lib/search-tutors";
import { getUserCountry } from "@/lib/geo";
import { reconcileUserSafepayPaperPurchases } from "@/lib/safepay-complete";
import { pageMetadata, itemListJsonLd } from "@/lib/seo";
import { PageConversion } from "@/components/PageConversion";

export const metadata = pageMetadata({
  title: "Past Papers – GCSE, A-Level, IGCSE & IB",
  description:
    "Browse past papers free. Download with Student Pass (10/month), Student Pro (unlimited), or pay per paper when offered.",
  path: "/past-papers",
});

export const dynamic = "force-dynamic";

function hrefWith(params: Record<string, string | number | undefined | null>) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value == null || value === "") continue;
    sp.set(key, String(value));
  }
  const q = sp.toString();
  return q ? `/past-papers?${q}` : "/past-papers";
}

export default async function PastPapersPage({
  searchParams,
}: {
  searchParams: Promise<{
    subject?: string;
    year?: string;
    country?: string;
    board?: string;
    level?: string;
    session?: string;
    q?: string;
    code?: string;
    paper?: string;
    documentType?: string;
    page?: string;
    checkout?: string;
    key?: string;
    token?: string;
  }>;
}) {
  const sp = await searchParams;
  const session = await auth();
  if (session?.user) {
    await reconcileUserSafepayPaperPurchases(session.user.id);
  }
  const currency = await getVisitorCurrency();
  const pinnedCountry = getUserCountry(await headers());
  const feePkr = await getPastPaperFeePkr();
  const feeLabel = feePkr === 0 ? "Free" : formatPaperDownloadFee(feePkr, currency);
  const subjects = pastPaperSubjects();
  const countries = curriculumCountries(pinnedCountry);
  const country = countries.find((name) => name === sp.country) || "";
  const boardsForCountry = country ? curriculumBoardsForCountry(country) : [];
  const board = resolvePastPaperBoard(country, sp.board);
  const levels = country && board ? curriculumLevelsForBoard(country, board) : [];
  const level = levels.find((name) => name === sp.level) || "";
  const curriculumSubjects =
    country && board && level ? curriculumSubjectsFor(country, board, level) : [];
  const subject =
    subjects.find((name) => name === sp.subject) ||
    curriculumSubjects.find((row) => row.subject === sp.subject)?.subject ||
    "";
  const year = PAST_PAPER_YEARS.includes(Number(sp.year) as (typeof PAST_PAPER_YEARS)[number])
    ? Number(sp.year)
    : sp.year
      ? Number(sp.year)
      : 0;
  const page = Math.max(1, Number(sp.page) || 1);
  const parsedQuery = sp.q ? parsePastPaperQuery(sp.q) : {};
  const paperFilters = mergePublicPaperFilters(
    {
      q: sp.q,
      code: sp.code,
      paper: sp.paper,
      subject: subject || undefined,
      board: board || sp.board,
      qualification: level || undefined,
      country: country || undefined,
      year: year || undefined,
      session: sp.session,
      documentType: sp.documentType,
    },
    parsedQuery,
  );
  const searching = hasPublicPaperSearchFilters(paperFilters);
  const tutorIntent = resolvePastPaperTutorIntent(paperFilters);

  const listings = subject && year ? papersForSubjectYear(subject, year) : [];
  const keys = listings.map((row) => row.key);
  const [files, purchases, searchResult, importedForSubject, boardCountRows] = await Promise.all([
    keys.length
      ? prisma.pastPaper.findMany({
          where: { catalogKey: { in: keys }, published: true, isActive: true },
        })
      : Promise.resolve([]),
    session?.user
      ? prisma.pastPaperPurchase.findMany({
          where: { userId: session.user.id, status: "PAID" },
          select: { catalogKey: true },
        })
      : Promise.resolve([]),
    searching || (country && board && subject)
      ? searchPublicPastPapers(paperFilters, page)
      : Promise.resolve(null),
    subject
      ? prisma.pastPaper.findMany({
          where: {
            subject,
            ...publicAvailabilityWhere(),
            ...(year ? { year } : {}),
            ...(sp.session ? { session: sp.session } : {}),
            ...(sp.documentType ? { documentType: sp.documentType } : {}),
            ...(board ? { board } : {}),
          },
          orderBy: [{ year: "desc" }, { session: "asc" }, { componentCode: "asc" }],
          take: 80,
        })
      : Promise.resolve([]),
    prisma.pastPaper.groupBy({
      by: ["board", "country"],
      where: publicAvailabilityWhere(),
      _count: { _all: true },
    }),
  ]);
  const boardCountsByCountry = new Map<string, Map<string, number>>();
  for (const row of boardCountRows) {
    if (!row.country) continue;
    const bucket = boardCountsByCountry.get(row.country) || new Map<string, number>();
    bucket.set(row.board, (bucket.get(row.board) || 0) + row._count._all);
    boardCountsByCountry.set(row.country, bucket);
  }
  const filterTree = buildPastPaperFilterTree(countries, boardCountsByCountry);
  const fileMap = new Map(files.map((row) => [row.catalogKey, row]));
  const owned = new Set(purchases.map((row) => row.catalogKey));
  const paperQuota =
    session?.user && session.user.role !== "ADMIN"
      ? await canDownloadPastPaper(session.user.id)
      : null;
  const boards = subject ? pastPaperBoards(subject) : [];
  const pages = searchResult ? Math.max(1, Math.ceil(searchResult.total / PAST_PAPER_PAGE_SIZE)) : 1;
  const selectedBoard = board || sp.board || "";
  const emptySearchHint =
    selectedBoard === "Pakistani" ? (
      <>
        The &quot;Pakistani&quot; board is for UAE schools only — there are no downloadable papers for it yet. For
        Pakistan Matric and FSc, use{" "}
        <Link href={hrefWith({ board: "FBISE", q: sp.q, subject: sp.subject, code: "", paper: sp.paper })}>
          FBISE
        </Link>{" "}
        (93 federal board papers). Cambridge codes such as 0620 belong under Cambridge IGCSE, not Pakistani.
      </>
    ) : ["Punjab Board", "Sindh Board", "KPK Board", "Balochistan Board", "AJK Board"].includes(selectedBoard) ? (
      <>
        Provincial board papers are not uploaded yet. Try{" "}
        <Link href={hrefWith({ board: "FBISE", q: sp.q, subject: sp.subject })}>FBISE</Link> for federal Matric/FSc
        model papers, or browse{" "}
        <Link href={hrefWith({ country: "Pakistan", board: "FBISE" })}>Pakistan → FBISE</Link>.
      </>
    ) : selectedBoard === "FBISE" && sp.code ? (
      <>
        FBISE papers do not use Cambridge syllabus codes. Clear the code field or search by subject only — e.g.{" "}
        <Link href={hrefWith({ board: "FBISE", subject: "Chemistry" })}>FBISE Chemistry</Link>.
      </>
    ) : undefined;

  const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://www.mytutoringhub.com";

  // Prefer indexable subject landings over filtered ?board= URLs (those are noindex).
  const paperHubItems = [
    {
      name: "Cambridge IGCSE Mathematics",
      path: "/past-papers/cambridge/igcse/mathematics-0580",
    },
    {
      name: "Cambridge A Level Physics",
      path: "/past-papers/cambridge/a-level/physics-9702",
    },
    {
      name: "Cambridge IGCSE Chemistry",
      path: "/past-papers/cambridge/igcse/chemistry-0620",
    },
    {
      name: "FBISE Matric Physics",
      path: "/past-papers/fbise/matric/physics",
    },
  ];

  return (
    <div className="page">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          ...itemListJsonLd({
            name: "Past Papers by Subject",
            description: "GCSE, A-Level, IGCSE and IB past papers available for download",
            path: "/past-papers",
            items: paperHubItems,
          }),
          url: `${SITE_URL}/past-papers`,
        }}
      />
      <div className="container">
        <h1 className="page-title">Past papers</h1>
        <p className="section-lead">
          Pick a country to browse, or search by board and subject.{" "}
          {feePkr === 0 ? (
            <>
              Downloads are <strong>free</strong> for signed-in users.
            </>
          ) : (
            <>
              Each download is <strong>{feeLabel}</strong>
              {session?.user
                ? ""
                : " — pay without an account, or sign in with Student Pass or Pro for included downloads"}
              .
            </>
          )}
        </p>
        <ValuePropStrip />
        {tutorIntent ? <PastPaperTutorCta {...tutorIntent} /> : null}
        {subject ? <SubjectStudyHubLinks subject={subject} compact /> : null}
        <SubjectHubTabs active="papers" />
        <PageConversion
          event="past_paper_view"
          dedupeKey={`paper_view_${subject || sp.q || "browse"}_${board || ""}_${year || ""}`}
          params={{
            subject: subject || undefined,
            board: board || undefined,
            year: year || undefined,
          }}
        />

        {sp.checkout === "success" && (
          <>
            <PageConversion
              event="past_paper_purchase"
              dedupeKey={`paper_${sp.key || sp.token || "ok"}`}
              params={{
                product: "Past Paper",
                plan: "PAST_PAPER",
                billing_period: "once",
                paperId: sp.key || undefined,
                subject: subject || undefined,
                board: board || undefined,
                actual_paid_value: feePkr === 0 ? 0 : undefined,
                value: feePkr === 0 ? 0 : undefined,
                currency,
                transaction_id: sp.token || sp.key || "paper",
                payment_source: "safepay",
              }}
            />
            <section className="panel paper-purchase-confirm" role="status" aria-live="polite">
              <div className="paper-purchase-confirm-copy">
                <p className="paper-purchase-confirm-kicker">Payment successful</p>
                <h2 className="paper-purchase-confirm-title">Your past paper is ready</h2>
                <p className="muted paper-purchase-confirm-lead">
                  {sp.key
                    ? "Download now and keep this page or your email for your records."
                    : "This paper is unlocked on your account. Keep your email receipt for your records."}
                </p>
                {sp.key ? (
                  <p className="paper-purchase-confirm-ref">
                    <span className="muted">Order reference</span>
                    <code>{sp.key}</code>
                  </p>
                ) : null}
              </div>
              <div className="paper-purchase-confirm-actions">
                {sp.key ? (
                  <a
                    className="btn"
                    href={`/api/past-papers/download?key=${encodeURIComponent(sp.key)}${
                      sp.token ? `&token=${encodeURIComponent(sp.token)}` : ""
                    }`}
                  >
                    Download your paper
                  </a>
                ) : null}
                {sp.token && !session?.user ? (
                  <p className="muted paper-purchase-confirm-note">
                    We also emailed your download link.
                  </p>
                ) : null}
                {session?.user ? (
                  <Link href="/dashboard/student" className="btn btn-secondary">
                    Back to dashboard
                  </Link>
                ) : null}
              </div>
            </section>
          </>
        )}
        {sp.checkout === "cancel" && (
          <p className="panel" role="status">
            Checkout cancelled. No charge was made.
          </p>
        )}
        {sp.checkout === "error" && (
          <p className="panel form-error" role="alert">
            Payment could not be confirmed. Try again or contact support.
          </p>
        )}

        {paperQuota ? (
          <PastPaperQuotaBanner
            used={paperQuota.used}
            limit={paperQuota.limit}
            includedInPlan={paperQuota.includedInPlan}
          />
        ) : !session?.user ? (
          <PastPaperQuotaBanner used={0} limit={0} includedInPlan={false} />
        ) : null}

        {!country && !subject && !searching ? (
          <>
            {(pinnedCountry === "PK" || pinnedCountry === "AE") && (
              <section className="panel" style={{ marginTop: "1rem" }}>
                <h2 style={{ marginTop: 0 }}>Popular in your region</h2>
                <div className="hero-ctas">
                  {pinnedCountry === "PK" ? (
                    <>
                      <Link href={hrefWith({ country: "Pakistan", board: "FBISE" })} className="btn btn-secondary">
                        Pakistan · FBISE
                      </Link>
                      <Link href={hrefWith({ board: "Cambridge IGCSE" })} className="btn btn-secondary">
                        Cambridge IGCSE
                      </Link>
                    </>
                  ) : (
                    <Link href={hrefWith({ country: "United Arab Emirates" })} className="btn btn-secondary">
                      Browse UAE boards
                    </Link>
                  )}
                </div>
              </section>
            )}
            <h2 className="past-paper-browse-title">Pick a country</h2>
            <div className="subject-directory" style={{ marginTop: "0.75rem" }}>
              {countries.map((name) => (
                <Link key={name} href={hrefWith({ country: name })} className="subject-tile">
                  <span className="subject-tile-name">{name}</span>
                </Link>
              ))}
            </div>
          </>
        ) : null}

        <PastPaperSearchForm
          tree={filterTree}
          pinnedCountry={pinnedCountry}
          initial={{
            q: sp.q,
            country: country || undefined,
            board: board || sp.board,
            level: level || undefined,
            subject: subject || undefined,
            code: sp.code,
            year: year ? String(year) : undefined,
            paper: sp.paper,
            session: sp.session,
            documentType: sp.documentType,
          }}
        />

        <p className="paper-crumb muted">
          <Link href="/past-papers">All countries</Link>
          {country ? (
            <>
              {" → "}
              <Link href={hrefWith({ country })}>{country}</Link>
            </>
          ) : null}
          {board ? (
            <>
              {" → "}
              <Link href={hrefWith({ country, board })}>{board}</Link>
            </>
          ) : null}
          {level ? (
            <>
              {" → "}
              <Link href={hrefWith({ country, board, level })}>{level}</Link>
            </>
          ) : null}
          {subject ? (
            <>
              {" → "}
              <Link href={hrefWith({ country, board, level, subject })}>{subject}</Link>
            </>
          ) : null}
          {year ? (
            <>
              {" → "}
              <Link href={hrefWith({ country, board, level, subject, year })}>{year}</Link>
            </>
          ) : null}
          {sp.session ? <>{" → "}{sp.session}</> : null}
        </p>

        {searchResult && searching ? (
          <section className="panel">
            <h2>Search results</h2>
            <p className="muted paper-results-meta">
              {searchResult.total.toLocaleString()} paper{searchResult.total === 1 ? "" : "s"}
              {pages > 1 ? ` · Page ${page} of ${pages.toLocaleString()}` : ""}
              {searchResult.total > 48 ? (
                <>
                  {" "}
                  · Add year, board, or paper code above to narrow results
                </>
              ) : null}
            </p>
            <PastPaperResultList
              papers={searchResult.papers}
              ownedKeys={owned}
              feeLabel={feeLabel}
              feePkr={feePkr}
              signedIn={Boolean(session?.user)}
              guestToken={sp.token}
              isAdmin={session?.user?.role === "ADMIN"}
              emptyMessage={emptySearchHint}
            />
            <PaginationNav
              page={page}
              pages={pages}
              hrefForPage={(n) => hrefWith({ ...sp, page: n })}
              label="Search results pages"
            />
          </section>
        ) : !country && !subject ? (
          null
        ) : country && !board ? (
          <div className="subject-directory" style={{ marginTop: "1rem" }}>
            {boardsForCountry.map((name) => (
              <Link key={name} href={hrefWith({ country, board: name })} className="subject-tile">
                <span className="subject-tile-name">{name}</span>
              </Link>
            ))}
          </div>
        ) : country && board && !level ? (
          <div className="subject-directory" style={{ marginTop: "1rem" }}>
            {levels.map((name) => (
              <Link key={name} href={hrefWith({ country, board, level: name })} className="subject-tile">
                <span className="subject-tile-name">{name}</span>
              </Link>
            ))}
          </div>
        ) : country && board && level && !subject ? (
          <div className="subject-directory" style={{ marginTop: "1rem" }}>
            {curriculumSubjects.map((row) => (
              <Link
                key={row.code}
                href={`/past-papers/${seoBoardSlug(row.board)}/${slugify(row.level)}/${subjectSeoSlug(row)}`}
                className="subject-tile"
              >
                <span className="subject-code">{row.code}</span>
                <span className="subject-tile-name">{row.subject}</span>
              </Link>
            ))}
          </div>
        ) : (
          <>
            {subject ? (
              <nav className="year-tabs" aria-label="Exam year">
                {PAST_PAPER_YEARS.map((y) => (
                  <Link
                    key={y}
                    href={hrefWith({ country, board, level, subject, year: y })}
                    className={`page-tab ${y === year ? "is-active" : ""}`}
                  >
                    {y}
                  </Link>
                ))}
              </nav>
            ) : null}
            {year ? (
              <nav className="year-tabs" aria-label="Exam session">
                {["Feb/Mar", "May/Jun", "Oct/Nov", "January", "June", "October", "November"].map((name) => (
                  <Link
                    key={name}
                    href={hrefWith({ country, board, level, subject, year, session: name })}
                    className={`page-tab ${sp.session === name ? "is-active" : ""}`}
                  >
                    {name}
                  </Link>
                ))}
              </nav>
            ) : null}

            {importedForSubject.length > 0 ? (
              <section className="paper-board panel">
                <h2>Available papers</h2>
                <div className="paper-rows">
                  {importedForSubject.map((paper) => (
                    <article key={paper.id} className="paper-row">
                      <div>
                        <h3>
                          {documentTypeLabel(paper.documentType) || paper.paperType}
                          {paper.componentCode ? ` · Paper ${paper.componentCode}` : ""}
                        </h3>
                        <p className="muted">
                          {paper.board} · {paper.year}
                          {paper.session ? ` · ${paper.session}` : ""}
                          {paper.syllabusCode ? ` · ${paper.syllabusCode}` : ""}
                        </p>
                      </div>
                      <PastPaperBuyButton
                        catalogKey={paper.catalogKey}
                        available
                        owned={owned.has(paper.catalogKey) || session?.user?.role === "ADMIN"}
                        feeLabel={feeLabel}
                        feePkr={feePkr}
                        signedIn={Boolean(session?.user)}
                        guestToken={sp.token}
                      />
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {listings.length > 0
              ? boards.map((boardName) => {
                  const rows = listings.filter((row) => row.board === boardName);
                  if (!rows.length) return null;
                  return (
                    <section key={boardName} className="paper-board panel">
                      <h2>{boardName} catalog</h2>
                      <div className="paper-rows">
                        {rows.map((row) => {
                          const file = fileMap.get(row.key);
                          const available = paperHasFile(file || {});
                          return (
                            <article key={row.key} className="paper-row">
                              <div>
                                <h3>{row.paperType}</h3>
                                <p className="muted">
                                  {row.subject} · {row.year}
                                </p>
                              </div>
                              <PastPaperBuyButton
                                catalogKey={row.key}
                                available={available}
                                owned={owned.has(row.key) || session?.user?.role === "ADMIN"}
                                feeLabel={feeLabel}
                                feePkr={feePkr}
                                signedIn={Boolean(session?.user)}
                                guestToken={sp.token}
                              />
                            </article>
                          );
                        })}
                      </div>
                    </section>
                  );
                })
              : null}
          </>
        )}

        {subject ? (
          <SubjectStudyHubLinks subject={subject} compact />
        ) : (
          <p className="muted" style={{ marginTop: "2rem" }}>
            Files are provided by My Tutoring Hub for revision. Exam boards own the original papers.{" "}
            <Link href="/search">Find a tutor</Link> or browse <Link href="/subjects">subjects</Link>.
          </p>
        )}
      </div>
    </div>
  );
}
