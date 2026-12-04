import type { Metadata } from "next";

import styles from "./not-found.module.scss";

export const metadata: Metadata = {
  title: "404 – Page Not Found | EZPZ Coffee",
  description: "This page does not exist.",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className={styles.page} data-egg-cursor="bean">
      <div className={styles.inner}>
        <button
          type="button"
          data-egg="cup-404"
          aria-label="A coffee cup"
          style={{ background: "none", border: "none", cursor: "pointer", fontSize: "4.5rem", lineHeight: 1, marginBottom: "0.5rem", display: "block", margin: "0 auto 0.5rem" }}
        >
          ☕
        </button>
        <p className={styles.eyebrow} id="nf-eyebrow">404 Error</p>
        <h1 className={styles.headline} id="nf-title">Lost in the beans?</h1>
        <p className={styles.subtext} id="nf-sub">
          The page you are looking for does not exist.
          <br />
          Let us get you back on track.
        </p>
        <div className={styles.actions}>
          <a href="/en" className={styles.btnPrimary} id="nf-home">
            Go to homepage
          </a>
          <a href="/en/design" className={styles.btnSecondary} id="nf-design">
            Design your bag
          </a>
        </div>
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){if(!/^\\/fr(\\/|$)/.test(location.pathname))return;document.title="404 – Page introuvable | EZPZ Coffee";var t={"nf-eyebrow":"Erreur 404","nf-title":"Perdu dans les grains?","nf-sub":"La page que vous cherchez n’existe pas. Revenons sur la bonne voie.","nf-home":"Retour à l’accueil","nf-design":"Concevez votre sac"};for(var k in t){var e=document.getElementById(k);if(e)e.textContent=t[k];}document.getElementById("nf-home").setAttribute("href","/fr");document.getElementById("nf-design").setAttribute("href","/fr/design");})();`,
        }}
      />
    </div>
  );
}
