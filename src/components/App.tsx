import { localizeNotice } from "../i18n/legacy";
import LanguageSwitcher from "./LanguageSwitcher";
import { LocaleBootstrap } from "../i18n/react";
import { t, label as localize } from "../i18n";
import { useLocale } from "../i18n/react";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  ChevronRight,
  CircleHelp,
  Download,
  Ellipsis,
  HardDrive,
  RotateCcw,
  Upload,
  X,
  Menu,
  Repeat2,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { cards as baseCards, emptyFilters, type CardFilters } from "../domain/catalog";
import {
  createBuild,
  makeArchive,
  mergeArchive,
  parseArchive,
  setQuantity,
  linkedBuilds,
} from "../domain/builds";
import { additionIssue, canCreateDeck, validateBuild } from "../domain/rules";
import type { Build, BuildKind, Card } from "../domain/schemas";
import { useArchive } from "../hooks/useArchive";
import { useCatalog } from "../hooks/useCatalog";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { downloadJson } from "../lib/files";
import { lockBodyScroll } from "../lib/scroll-lock";
import Sidebar from "./Sidebar";
import Dashboard from "./Dashboard";
import Catalog, { CardDetails } from "./Catalog";
import Builder from "./Builder";
import Library from "./Library";
import BuildSummary, { summaryComposition } from "./BuildSummary";
import Guide from "./Guide";
import {
  builderSelectionFromHash,
  summaryHash,
  viewFromPath,
  workspaceHref,
  workspaceLocation,
  viewLabels as labels,
  type View,
  type WorkspacePrefix,
} from "../domain/navigation";
import { FactionColorsProvider } from "./FactionColorsContext";
import { Button, Dialog } from "./ui";
import { analysisViews, followWorkspaceLink, NextMore, NextNavigation, NextSectionNavigation } from "./NextNavigation";
import { WorkspacePresentation } from "./WorkspacePresentation";
import GundamHangarBrand from "./GundamHangarBrand";
import ThemeSwitcher from "./ThemeSwitcher";
import { NextDesktopTools } from "./NextNavigation";

export type { View } from "../domain/navigation";
// Vite removes this import entirely from production builds, including previews.
const Admin = import.meta.env.DEV ? lazy(() => import("./Admin")) : null;
const BattleCompanion = lazy(() => import("./BattleCompanion"));
const AttackLab = lazy(() => import("./AttackLab"));
const SynergyAnalyzer = lazy(() => import("./SynergyAnalyzer"));
const TacticsArchitect = lazy(() => import("./TacticsArchitect"));
const SquadWeaknessDetector = lazy(() => import("./SquadWeaknessDetector"));
const ADMIN_ENABLED = import.meta.env.DEV;
export default function App({ initialView = "overview", prefix = "", modern = prefix !== "/old" && prefix !== "/old-style" }: {
  initialView?: View;
  modern?: boolean;
  prefix?: WorkspacePrefix;
}) {
  const locale = useLocale();
  const [view, setView] = useState<View>(initialView);
  const [summaryId, setSummaryId] = useState<string | undefined>();
  const [summaryDraft, setSummaryDraft] = useState<Build>();
  const compactNavigation = useMediaQuery("(max-width: 950px)");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const navigationDialog = useRef<HTMLDialogElement>(null);
  const navigationToggle = useRef<HTMLButtonElement>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  useEffect(() => {
    if (modern || !compactNavigation || !navigationOpen) return;
    const dialog = navigationDialog.current;
    const unlockScroll = lockBodyScroll();
    dialog?.showModal();
    dialog?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      dialog?.close();
      unlockScroll();
    };
  }, [compactNavigation, navigationOpen, modern]);
  useEffect(() => { setNavigationOpen(false); }, [compactNavigation]);
  function closeNavigation() {
    setNavigationOpen(false);
    navigationToggle.current?.focus();
  }
  const [selected, setSelected] = useState<Partial<Record<BuildKind, string>>>(
    {},
  );
  const [detail, setDetail] = useState<Card | null>(null);
  const [detailHistory, setDetailHistory] = useState<Card[]>([]);
  function openDetails(card: Card) {
    setDetailHistory([]);
    setDetail(card);
  }
  const [preparingDeck, setPreparingDeck] = useState(false);
  const [builderFilters, setBuilderFilters] = useState<Record<BuildKind, CardFilters>>({
    squad: { ...emptyFilters },
    deck: { ...emptyFilters },
  });
  const [showUnavailableTactics, setShowUnavailableTactics] = useState(false);
  const [battleSquadId, setBattleSquadId] = useState<string | undefined>();
  const [message, setMessage] = useState("");
  const [resetOpen, setResetOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const archive = useArchive();
  const catalog = useCatalog(baseCards, ADMIN_ENABLED);
  const cards = catalog.cards;
  const catalogDirty = useRef(false);
  const [pendingNavigation, setPendingNavigation] = useState<string | null>(null);
  const locationHandler = useRef<() => void>(() => {});
  useEffect(() => {
    const handle = () => {
      const { pathname, search, hash } = window.location;
      const target = workspaceLocation(pathname, hash, ADMIN_ENABLED, prefix);
      const home = workspaceHref(prefix, "overview");
      if (catalogDirty.current && target.view !== "admin") {
        window.history.replaceState(null, "", workspaceHref(prefix, "admin"));
        setPendingNavigation(target.href.replace(/(#.*)?$/, match => search + match));
        return;
      }
      const importedSelection = builderSelectionFromHash(hash);
      if (importedSelection && (target.view === "squad" || target.view === "deck")) {
        setSelected(target.view === "squad" ? { squad: importedSelection.buildId }
          : { deck: importedSelection.buildId, squad: importedSelection.squadId });
        setPreparingDeck(false);
      }
      // Preserve native anchors and campaign query parameters on page loads.
      if ((pathname === home || pathname === home + "/") && hash && target.href !== home) {
        const url = new URL(target.href, window.location.origin);
        url.search = search;
        window.history.replaceState(null, "", url);
      }
      if (target.view !== "match") setBattleSquadId(undefined);
      setView(target.view);
      setSummaryId(target.buildId);
      if (!hash || importedSelection || target.href !== workspaceHref(prefix, target.view) || target.view === "summary") {
        window.scrollTo({ top: 0 });
      }
    };
    locationHandler.current = handle;
    handle();
    window.addEventListener("popstate", handle);
    window.addEventListener("hashchange", handle);
    return () => {
      window.removeEventListener("popstate", handle);
      window.removeEventListener("hashchange", handle);
    };
  }, [prefix]);
  useEffect(() => {
    document.title = `${localize(labels[view])} — HANGAR`;
  }, [view, locale]);
  useEffect(() => {
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }, [view, summaryId]);
  function navigate(target: View) {
    navigateTo(workspaceHref(prefix, target === "admin" && !ADMIN_ENABLED ? "overview" : target));
  }
  function navigateTo(href: string) {
    const url = new URL(href, window.location.origin);
    if (catalogDirty.current && viewFromPath(url.pathname.slice(prefix.length), ADMIN_ENABLED) !== "admin") {
      setPendingNavigation(href);
      return;
    }
    if (window.location.href === url.href) return;
    window.history.pushState(null, "", url);
    locationHandler.current();
  }
  function safe(action: () => void) {
    try {
      action();
      return true;
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "The operation could not be completed.",
      );
      return false;
    }
  }
  function active(kind: BuildKind): Build | undefined {
    return (
      archive.builds.find(
        (build) => build.id === selected[kind] && build.kind === kind,
      ) ??
      archive.builds.find(
        (build) =>
          build.kind === kind &&
          (kind === "squad" || build.squadId === active("squad")?.id),
      )
    );
  }
  function open(build: Build) {
    setPreparingDeck(false);
    setSelected(
      build.kind === "deck"
        ? { deck: build.id, squad: build.squadId }
        : {
            squad: build.id,
            deck: archive.builds.find(
              (item) => item.kind === "deck" && item.squadId === build.id,
            )?.id,
          },
    );
    navigate(build.kind);
  }
  function preview(build: Build) {
    if (view !== "summary") setSummaryDraft(undefined);
    navigateTo(workspaceHref(prefix, "summary") + summaryHash(build.id));
  }
  function openTacticsProposal(proposal: Build) {
    return safe(() => {
      if (archive.builds.length >= 500) throw new Error("Archive full: export or delete a build.");
      if (proposal.kind !== "deck" ||
        validateBuild(proposal, cards, archive.builds).some(issue => issue.severity === "error")) {
        throw new Error("This proposal no longer passes composition checks. Refresh the preview.");
      }
      const copy = {
        ...createBuild("deck"), squadId: proposal.squadId, entries: proposal.entries,
        name: t("app.p0.architect.copy", { p0: proposal.name.slice(0, 83) }),
      };
      archive.update([copy, ...archive.builds]);
      open(copy);
    });
  }
  function create(kind: BuildKind, squadId?: string) {
    if (kind === "deck" && !squadId) {
      setPreparingDeck(true);
      navigate("deck");
      return;
    }
    safe(() => {
      if (
        kind === "deck" &&
        !canCreateDeck(
          archive.builds.find(
            (item) => item.id === squadId && item.kind === "squad",
          ),
          cards,
        )
      )
        throw new Error(
          "Choose a squad with at least one available unit before creating a tactics deck.",
        );
      if (archive.builds.length >= 500)
        throw new Error("Archive full: export or delete a build.");
      const build = {
        ...createBuild(kind),
        name: localize(kind === "squad" ? "New squad" : "New tactics deck"),
        ...(kind === "deck" ? { squadId } : {}),
      };
      archive.update([build, ...archive.builds]);
      open(build);
    });
  }
  function change(build: Build) {
    return safe(() => {
      const normalized = {
        ...build,
        name: build.name.trim()
          ? build.name
          : build.kind === "squad"
            ? "New squad"
            : "New tactics deck",
      };
      archive.update(
        archive.builds.map((item) =>
          item.id === build.id ? normalized : item,
        ),
      );
      if (summaryDraft?.id === build.id && summaryDraft.name === normalized.name) setSummaryDraft(undefined);
    });
  }
  function detailAdditionIssue(card: Card) {
    if (card.kind === "tactics" && preparingDeck)
      return "Choose a squad and create its linked deck in the builder first.";
    const build = active(card.kind === "unit" ? "squad" : "deck");
    if (build) return additionIssue(build, card, cards, archive.builds);
    if (card.kind === "tactics")
      return "Choose a squad and create its linked deck in the builder first.";
    return undefined;
  }
  function addFromDetail(card: Card) {
    safe(() => {
      const issue = detailAdditionIssue(card);
      if (issue) throw new Error(issue);
      const kind: BuildKind = card.kind === "unit" ? "squad" : "deck";
      const existing = active(kind);
      if (!existing && archive.builds.length >= 500)
        throw new Error("Archive full.");
      const build = existing ?? createBuild(kind);
      const updated = setQuantity(
        build,
        card.id,
        (build.entries.find((entry) => entry.cardId === card.id)?.quantity ??
          0) + 1,
      );
      archive.update(
        existing
          ? archive.builds.map((item) =>
              item.id === build.id ? updated : item,
            )
          : [updated, ...archive.builds],
      );
      setDetail(null);
      setDetailHistory([]);
      open(updated);
    });
  }
  async function importFile(file?: File) {
    if (!file) return;
    if (file.size > 2_000_000) {
      setMessage("File too large: maximum 2 MB.");
      return;
    }
    try {
      const incoming = parseArchive(await file.text());
      archive.update(mergeArchive(archive.builds, incoming));
      navigate("library");
      setMessage(
        t("app.p0.builds.imported.existing.builds.have.been.preserved", { p0: incoming.builds.length }),
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Unable to read the file.",
      );
    }
  }
  const sortedBuilds = [...archive.builds].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt),
  );
  const archivedSummary = archive.builds.find(build => build.id === summaryId);
  const activeSummaryDraft = summaryDraft && (summaryDraft.id === summaryId ||
    (summaryDraft.kind === "squad" && archivedSummary?.squadId === summaryDraft.id))
    ? summaryDraft : undefined;
  const summaryBuilds = activeSummaryDraft
    ? archive.builds.map(build => build.id === activeSummaryDraft.id ? activeSummaryDraft : build)
    : archive.builds;
  const summaryBuild = summaryBuilds.find(build => build.id === summaryId);
  const summary = summaryBuild ? summaryComposition(summaryBuild, summaryBuilds) : undefined;
  const summaryCards = summary ? cards.filter(card =>
    (summary.squad?.entries ?? []).some(entry => entry.cardId === card.id) ||
    (summary.deck?.entries ?? []).some(entry => entry.cardId === card.id),
  ) : [];
  const switchHref = modern ? "/old" : "/";
  const switchLink = <a className="interface-switch" href={switchHref} onClick={event => {
    if (catalogDirty.current) followWorkspaceLink(event, () => {
      setMoreOpen(false);
      closeNavigation();
      setPendingNavigation(new URL(switchHref, window.location.origin).href);
    });
  }}><Repeat2 size={16} aria-hidden="true" />{t(modern ? "migration.classic.interface" : "migration.new.interface")}</a>;
  return (
    <FactionColorsProvider colors={catalog.edits.factionColors}>
      <LocaleBootstrap />
      <WorkspacePresentation.Provider value={{ modern, prefix }}>
      <div className={`app-shell${modern ? " next-workspace" : ""}${sidebarCollapsed ? " sidebar-collapsed" : ""}`}>
        <a
          className="skip-link"
          href="#main-content"
          onClick={(event) => {
            event.preventDefault();
            document.getElementById("main-content")?.focus();
            document.getElementById("main-content")?.scrollIntoView();
          }}
        >
          {t("app.skip.to.content")}</a>
        {modern ? <><NextNavigation view={view} navigate={navigate} /><NextDesktopTools view={view} navigate={navigate} /></> : !compactNavigation ? <Sidebar
          view={view}
          navigate={navigate}
          count={archive.builds.length}
          adminEnabled={ADMIN_ENABLED}
          hidden={sidebarCollapsed}
          onClose={() => { setSidebarCollapsed(true); navigationToggle.current?.focus(); }}
        /> : (
          <dialog ref={navigationDialog} id="navigation-drawer" className="navigation-drawer"
            aria-label={t("app.navigation")} onCancel={closeNavigation}
            onClick={(event) => { if (event.target === event.currentTarget) closeNavigation(); }}>
            <Sidebar view={view} navigate={navigate} count={archive.builds.length}
              adminEnabled={ADMIN_ENABLED} mobile onClose={closeNavigation} onNavigate={closeNavigation} />
          </dialog>
        )}
        <div className="main-shell">
          {modern ? <header className="next-header">
            <a href={workspaceHref(prefix, "overview")} onClick={event => followWorkspaceLink(event, () => navigate("overview"))}
              className="next-wordmark"><GundamHangarBrand /></a>
            <div className="next-header-actions"><LanguageSwitcher /><div className="cyber-header-theme"><ThemeSwitcher /></div>
              {archive.error || catalog.error ? <span className="next-local-status">{t("app.check.saved.data")}</span>
                : archive.ready && catalog.ready && <span className="next-local-status">{t("app.saved.locally")}</span>}
              <button type="button" className="next-more-trigger" aria-haspopup="dialog" aria-expanded={moreOpen}
                onClick={event => {
                  event.currentTarget.focus({ preventScroll: true });
                  setMoreOpen(true);
                }}>
                <Ellipsis size={20} aria-hidden="true" /><span>{t("app.more")}</span>
              </button>
            </div>
          </header> : <header className="topbar">
            <button ref={navigationToggle} type="button" className="navigation-toggle"
              aria-label={localize(compactNavigation ? "Open navigation" : sidebarCollapsed ? "Show navigation" : "Hide navigation")}
              aria-expanded={compactNavigation ? navigationOpen : !sidebarCollapsed}
              aria-controls={compactNavigation ? "navigation-drawer" : "workspace-navigation"}
              onClick={() => compactNavigation ? setNavigationOpen(true) : setSidebarCollapsed((previous) => !previous)}>
              {compactNavigation ? <Menu size={21} /> : sidebarCollapsed ? <PanelLeftOpen size={21} /> : <PanelLeftClose size={21} />}
            </button>
            <div className="breadcrumb">
              <span>{t("app.workspace")}</span>
              <ChevronRight size={12} />
              <strong>{localize(labels[view])}</strong>
            </div>
            <div className="topbar-actions"><LanguageSwitcher />
              <span
                className={`storage-status ${archive.error || catalog.error ? "storage-error" : ""}`}
              >
                <span className="live-dot" />
                <span className="storage-status-label">{localize(!archive.ready || !catalog.ready
                  ? "LOADING"
                  : archive.error || catalog.error
                    ? "CHECK SAVED DATA"
                    : "SAVED LOCALLY")}</span>
              </span>
              <button
                className="help-button"
                aria-label={t("app.open.guide.and.sources")}
                onClick={() => navigate("guide")}
              >
                <CircleHelp size={18} />
              </button>
            </div>
          </header>}
          <main id="main-content" className="main-content" tabIndex={-1}>
            {modern && (view === "units" || view === "tactics") &&
              <NextSectionNavigation view={view} navigate={navigate} sections={["units", "tactics"]} label={t("app.catalog")} />}
            {ADMIN_ENABLED && catalog.error && view !== "admin" && (
              <div className="storage-alert" role="alert">
                <p>{localizeNotice(catalog.error)}</p>
                <Button onClick={() => navigate("admin")}>
                  {t("app.open.administration")}</Button>
              </div>
            )}
            {archive.error && (
              <div className="storage-alert" role="alert">
                <p>{localizeNotice(archive.error)}</p>
                <div className="flex flex-wrap gap-2">
                  {archive.blocked ? (
                    <>
                      <Button onClick={archive.recoverRaw}>
                        <Download size={14} />
                        {t("app.export.original.data")}</Button>
                      <Button onClick={() => setResetOpen(true)}>
                        <RotateCcw size={14} />
                        {t("app.reset.archive")}</Button>
                    </>
                  ) : (
                    <Button
                      onClick={() =>
                        downloadJson(
                          makeArchive(archive.builds),
                          "hangar-recovery.json",
                        )
                      }
                    >
                      {t("app.export.archive")}</Button>
                  )}
                </div>
              </div>
            )}
            {view === "overview" && (
              <Dashboard
                cards={cards}
                builds={sortedBuilds}
                navigate={navigate}
                create={create}
                open={open}
                onPreview={preview}
                onImport={() => input.current?.click()}
              />
            )}
            {(view === "units" || view === "tactics") && (
              <Catalog
                kind={view === "units" ? "unit" : "tactics"}
                cards={cards}
                onDetails={openDetails}
                onGuide={() => navigate("guide")}
              />
            )}
            {(view === "squad" || view === "deck") && (
              <Builder
                key={`${view}-${view === "deck" && preparingDeck ? "new" : (active(view)?.id ?? "empty")}`}
                kind={view}
                build={
                  view === "deck" && preparingDeck ? undefined : active(view)
                }
                workspaceSquad={active("squad")}
                workspaceDeck={active("deck")}
                filters={builderFilters[view]}
                onFiltersChange={(filters) =>
                  setBuilderFilters((previous) => {
                    const other = view === "squad" ? "deck" : "squad";
                    const otherFilters = previous[other];
                    return {
                      ...previous,
                      [view]: filters,
                      [other]: {
                        ...otherFilters,
                        hiddenSets: filters.hiddenSets,
                        set: filters.hiddenSets?.includes(otherFilters.set) ? "" : otherFilters.set,
                      },
                    };
                  })
                }
                showUnavailable={showUnavailableTactics}
                onShowUnavailableChange={setShowUnavailableTactics}
                cards={cards}
                builds={archive.builds}
                onOpen={open}
                onChange={change}
                onSave={change}
                previewName={summaryDraft && summaryDraft.id === active(view)?.id ? summaryDraft.name : undefined}
                onPreviewSummary={(draft, target) => {
                  setSummaryDraft(draft);
                  navigateTo(workspaceHref(prefix, "summary") + summaryHash(target.id));
                }}
                onCreate={create}
                onGuide={() => navigate("guide")}
                onDetails={openDetails}
                onStageChange={(kind) => {
                  const squad = active("squad");
                  if (kind === "deck" && !active("deck") && canCreateDeck(squad, cards)) {
                    create("deck", squad!.id);
                    return;
                  }
                  setPreparingDeck(false);
                  navigate(kind);
                }}
                onSelectSquad={(squad) =>
                  setSelected({
                    squad: squad.id,
                    deck:
                      view === "deck" && !preparingDeck
                        ? active("deck")?.id
                        : archive.builds.find(
                            (item) =>
                              item.kind === "deck" && item.squadId === squad.id,
                          )?.id,
                  })
                }
                onBattle={modern ? undefined : (squad) => {
                  setBattleSquadId(squad.id);
                  navigate("match");
                }}
              />
            )}
            {view === "match" && (
              <Suspense fallback={<p>{t("app.loading.battle.companion")}</p>}>
                <BattleCompanion
                  builds={archive.builds}
                  cards={cards}
                  preferredSquadId={battleSquadId}
                  onDetails={openDetails}
                />
              </Suspense>
            )}
            {view === "attackLab" && (
              <Suspense fallback={<p>{t("app.loading.attack.lab")}</p>}>
                <AttackLab cards={cards} navigate={navigate} />
              </Suspense>
            )}
            {view === "synergy" && (
              <Suspense fallback={<p>{t("app.loading.synergy.analyzer")}</p>}>
                <SynergyAnalyzer
                  navigate={navigate}
                  cards={cards}
                  builds={archive.builds}
                  preferredSquadId={active("squad")?.id}
                  preferredDeckId={active("deck")?.id}
                  onDetails={openDetails}
                />
              </Suspense>
            )}
            {view === "architect" && (
              <Suspense fallback={<p>{t("app.loading.tactics.architect")}</p>}>
                <TacticsArchitect cards={cards} builds={archive.builds}
                  preferredSquadId={active("squad")?.id} preferredDeckId={active("deck")?.id}
                  onDetails={openDetails}
                  onOpenProposal={openTacticsProposal}
                />
              </Suspense>
            )}
            {view === "weakness" && (
              <Suspense fallback={<p>{t("app.loading.squad.weakness.detector")}</p>}>
                <SquadWeaknessDetector cards={cards} builds={archive.builds}
                  preferredSquadId={active("squad")?.id} preferredDeckId={active("deck")?.id} />
              </Suspense>
            )}
            {view === "library" && (
              <Library
                builds={archive.builds}
                cards={cards}
                onOpen={preview}
                onEdit={open}
                onCreate={create}
                onImport={() => input.current?.click()}
                onDelete={(id) =>
                  safe(() =>
                    archive.update(
                      archive.builds.filter((build) => build.id !== id),
                    ),
                  )
                }
                onDuplicate={(build) =>
                  safe(() => {
                    archive.update(
                      mergeArchive(
                        archive.builds,
                        makeArchive(
                          linkedBuilds(build, archive.builds).map((item) => ({
                            ...item,
                            name: `${item.name.slice(0, 92)} (copy)`,
                            createdAt: new Date().toISOString(),
                            updatedAt: new Date().toISOString(),
                          })),
                        ),
                      ),
                    );
                    setMessage("Linked builds copied to your archive.");
                  })
                }
              />
            )}
            {view === "summary" && (
              archive.ready ? <BuildSummary
                build={summaryBuild}
                builds={summaryBuilds}
                cards={cards}
                draft={Boolean(activeSummaryDraft)}
                onEdit={open}
                onOpen={preview}
                onBack={() => navigate("library")}
                onDetails={openDetails}
              /> : <p>{t("app.loading.saved.build")}</p>
            )}
            {view === "guide" && <Guide adminEnabled={ADMIN_ENABLED} />}
            {ADMIN_ENABLED && view === "admin" && Admin && (
              <Suspense fallback={<p>{t("app.loading.editor")}</p>}>
                <Admin
                  baseCards={baseCards}
                  manager={catalog}
                  builds={archive.builds}
                  onDirtyChange={(dirty) => {
                    catalogDirty.current = dirty;
                  }}
                />
              </Suspense>
            )}
            {modern && analysisViews.some(section => section === view) &&
              <NextSectionNavigation view={view} navigate={navigate} sections={analysisViews} label={t("analysisheading.analysis.tools")} />}
          </main>
          <footer className="footer">
            <span>
              {t("app.hangar")}<i /> {t("app.an.independent.gundam.assemble.project")}</span>
            <a className="footer-privacy" href={`${prefix}/privacy/`}>
              {t("common.privacy.local.storage")}</a>
            {localize(switchLink)}
            <span>
              <HardDrive size={12} /> {t("app.built.to.stay.local")}<ArrowUpRight size={12} />
            </span>
          </footer>
        </div>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          className="sr-only"
          aria-label={t("app.import.archive.json")}
          onChange={(event) => {
            void importFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {modern && moreOpen && <Dialog title={t("app.more")} className="next-more-dialog" onClose={() => setMoreOpen(false)}>
          <NextMore view={view} adminEnabled={ADMIN_ENABLED} navigate={target => {
            setMoreOpen(false);
            navigate(target);
          }} />
        </Dialog>}
        {detail && (
          <CardDetails
            key={modern ? "card-details" : detail.id}
            card={detail}
            onClose={() => {
              setDetail(null);
              setDetailHistory([]);
            }}
            onAdd={view === "squad" || view === "deck" ? addFromDetail : undefined}
            addIssue={detailAdditionIssue(detail)}
            catalog={view === "summary" ? summaryCards : cards}
            onRelatedDetails={(card) => {
              setDetailHistory(history => modern ? [...history, detail] : [detail]);
              setDetail(card);
            }}
            onBackToUnit={
              detailHistory.length
                ? () => {
                    setDetail(detailHistory[detailHistory.length - 1]);
                    setDetailHistory(detailHistory.slice(0, -1));
                  }
                : undefined
            }
          />
        )}
        {message && (
          <div className="toast" role="status">
            <Upload size={17} />
            <span>{localizeNotice(message)}</span>
            <button aria-label={t("app.dismiss.message")} onClick={() => setMessage("")}>
              <X size={17} />
            </button>
          </div>
        )}
        {resetOpen && (
          <Dialog
            title={t("app.reset.the.archive")}
            onClose={() => setResetOpen(false)}
          >
            <p className="dialog-copy">
              {t("app.this.replaces.unreadable.local.data.with.an.empty.archive")}</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={archive.recoverRaw}>{t("app.export.original.data")}</Button>
              <Button
                variant="danger"
                onClick={() => {
                  archive.reset();
                  setResetOpen(false);
                }}
              >
                {t("admin.reset")}</Button>
              <Button onClick={() => setResetOpen(false)}>{t("admin.cancel")}</Button>
            </div>
          </Dialog>
        )}
        {pendingNavigation && (
          <Dialog
            title={t("app.leave.without.saving")}
            onClose={() => setPendingNavigation(null)}
          >
            <p className="dialog-copy">
              {t("app.there.are.unsaved.card.or.color.changes.in.the")}</p>
            <div className="admin-toolbar">
              <Button onClick={() => setPendingNavigation(null)}>
                {t("app.stay.in.the.panel")}</Button>
              <Button
                variant="danger"
                onClick={() => {
                  catalogDirty.current = false;
                  if (pendingNavigation.startsWith("http")) window.location.assign(pendingNavigation);
                  else navigateTo(pendingNavigation);
                  setPendingNavigation(null);
                }}
              >
                {t("admin.discard.and.continue")}</Button>
            </div>
          </Dialog>
        )}
      </div>
      </WorkspacePresentation.Provider>
    </FactionColorsProvider>
  );
}
