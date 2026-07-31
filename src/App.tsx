import { cases } from "./data";
import { useRoute } from "./routes";
import { CaseView } from "./views/CaseView";
import { IndexView } from "./views/IndexView";

export function App() {
  const route = useRoute();

  return (
    <div className="page">
      <header className="app-header">
        <a className="brand" href="#/" style={{ textDecoration: "none" }}>
          <strong className="serif">KMP-Repair-Mining</strong>
        </a>
        <nav>
          <a className={`navlink${route.name === "index" ? " active" : ""}`} href="#/">
            Index
          </a>
          <a
            className={`navlink${route.name === "case" ? " active" : ""}`}
            href={`#/case/${cases[0].repo.owner}/${cases[0].repo.name}/${cases[0].pull_request.number}`}
          >
            Case
          </a>
        </nav>
      </header>

      {route.name === "index" && <IndexView initialParams={route.params} />}
      {route.name === "case" && <CaseView route={route} />}

      <Attribution />
    </div>
  );
}

// Shown on every page, not tucked behind a link. The diffs this site renders are other
// people's work, and until 2026-07-30 it displayed them with no notice at all — see the
// mining repo's docs/ethics.md, defects D2 and D6.
function Attribution() {
  return (
    <footer className="attribution">
      <p>
        Each case embeds diff fragments of the repository it names. Those fragments remain the
        work of their original authors, under the licence linked on that case — resolved to the
        commit that was mined, not to the project&rsquo;s state today. This corpus claims no
        ownership over them and reproduces them for research.
      </p>
      <p>
        Corpus metadata: CC-BY-4.0. Site code: MIT. Built with React, react-dom and scheduler
        (MIT, © Meta Platforms, Inc. and affiliates) — see NOTICE.
      </p>
      <p>
        Commit author names and e-mail addresses are not published. Repository, PR number and
        commit SHA are, because reproducibility needs them, so this is pseudonymisation and not
        anonymisation. To request erasure of data concerning you:{" "}
        <a href="mailto:bobadillasuarezsantiago@gmail.com">bobadillasuarezsantiago@gmail.com</a>.
      </p>
    </footer>
  );
}
