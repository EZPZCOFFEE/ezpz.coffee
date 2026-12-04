"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import styles from "./cookieConsent.module.scss";

const STORAGE_KEY = "cookie-consent";

const CookieConsent = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) setVisible(true);
  }, []);

  const accept = () => {
    localStorage.setItem(STORAGE_KEY, "accepted");
    setVisible(false);
  };

  const decline = () => {
    localStorage.setItem(STORAGE_KEY, "declined");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className={styles.banner} role="dialog" aria-label="Cookie consent">
      <p className={styles.text}>
        We use cookies to measure traffic and our ads (Google, Meta), only if you accept.{" "}
        <Link href="/en/privacy-policy" className={styles.link}>Learn more</Link>
      </p>
      <div className={styles.actions}>
        <button type="button" className={styles.btnAccept} onClick={accept}>Accept all</button>
        <button type="button" className={styles.btnDecline} onClick={decline}>Decline</button>
      </div>
    </div>
  );
};

export default CookieConsent;
