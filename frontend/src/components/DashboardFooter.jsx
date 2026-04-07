import { useMemo } from "react";
import { useLocation } from "react-router-dom";

/** Ordered: more specific paths first (prefix + detail routes). */
const FOOTER_RULES = [
  {
    match: (p) => /\/hackathons\/[^/]+\/submissions/.test(p),
    label: "Hackathons — submissions",
  },
  {
    match: (p) => /^\/dashboard\/project-reviews\/.+/.test(p),
    label: "Project review",
  },
  { match: (p) => /^\/dashboard\/support\/.+/.test(p), label: "Support" },
  { prefix: "/dashboard/path-levels", label: "Path levels" },
  { prefix: "/dashboard/solo-stages", label: "Solo Stages" },
  { prefix: "/dashboard/project-reviews", label: "Project Reviews" },
  { prefix: "/dashboard/challenges", label: "Challenges" },
  { prefix: "/dashboard/languages", label: "Languages" },
  { prefix: "/dashboard/users", label: "Users" },
  { prefix: "/dashboard/ranks", label: "Ranks" },
  { prefix: "/dashboard/badges", label: "Badges" },
  { prefix: "/dashboard/support", label: "Support" },
  { prefix: "/dashboard/hackathons", label: "Hackathons" },
  { prefix: "/dashboard", label: "League of Codes" },
];

function footerLabelForPath(pathname) {
  const p = pathname.replace(/\/+$/, "") || "/dashboard";
  for (const rule of FOOTER_RULES) {
    if (rule.match && rule.match(p)) return rule.label;
    if (rule.prefix && (p === rule.prefix || p.startsWith(`${rule.prefix}/`))) {
      return rule.label;
    }
  }
  return "League of Codes";
}

export default function DashboardFooter() {
  const { pathname } = useLocation();
  const sectionLabel = useMemo(() => footerLabelForPath(pathname), [pathname]);
  const year = new Date().getFullYear();

  return (
    <footer className="dashboard-admin-footer" role="contentinfo">
      <div className="container-fluid px-3">
        <div className="row align-items-center">
          <div className="col-12 text-center text-md-start small text-muted">
            © {year} LeagueOfCode ·{" "}
            <span className="fw-semibold text-body">{sectionLabel}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
