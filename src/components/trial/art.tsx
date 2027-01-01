import styles from "./trial.module.css";

export function Illustration({ icon }: { icon: string | null }) {
  return <span className={styles.art} aria-hidden>
    {icon === "cup" ? (
      <svg  viewBox="0 0 64 56" fill="none" stroke="#483931" strokeWidth="1.8" aria-hidden="true">
      <ellipse cx="30" cy="45" rx="24" ry="5" fill="#F2D4AF"/>
      <path d="M47 25c19-4 12 14-2 12" strokeWidth="3"/>
      <path d="M11 23q1 23 19 23t19-23" fill="#C76942"/>
      <ellipse cx="30" cy="23" rx="19" ry="5.5" fill="#FFEBCD"/>
      <ellipse cx="30" cy="24" rx="15" ry="3.7" fill="#744734" stroke="none"/>
      <path d="M17 31q2 8 8 10" stroke="#F7C09C" strokeWidth="2.6"/>
      <path d="M25 14c-6-4 6-7 0-11m10 11c-5-3 5-5 1-9" className={styles.detail}/>
      </svg>
    ) : icon === "camera" ? (
      <svg  viewBox="0 0 64 56" fill="none" stroke="#483931" strokeWidth="1.8" aria-hidden="true">
      <path fill="#E4B971" stroke="none" d="M5 45q0-27 21-32t31 25L54 47Z" opacity=".5"/>
      <path d="M6 48V27h52v21" fill="#D9A272"/>
      <path d="M20 48V14h24v34" fill="#E9C090"/>
      <path d="M18 14h28v5H18zm3 8h22M4 27h15m26 0h15" fill="#4F9891"/>
      <path d="M25 48V35q0-6 7-10 7 4 7 10v13" fill="#397B79"/>
      <path d="M10 44V34l3-3 3 3v10zm38 0V34l3-3 3 3v10z" fill="#79533B"/>
      <path d="M32 36v12m-5-9h10" stroke="#F5D79C"/>
      <path d="M3 49h58M21 13V8m22 5V8"/>
      <path d="M8 25V14q3-11 6 0v11" fill="#749077"/>
      </svg>
    ) : (
      <svg viewBox="0 0 64 56" fill="none" stroke="#483931" strokeWidth="1.8">
        {icon === "fork" ? <>
          <ellipse cx="32" cy="43" rx="28" ry="5" fill="#F2D4AF" />
          <path d="M8 39c3-25 44-28 48 0Z" fill="#EDB44F" />
          <path d="M6 39h52l-4 5H10Z" fill="#D77A48" />
          <circle cx="32" cy="16" r="4" fill="#C76942" />
          <path d="M17 33q2-5 8-8" stroke="#FFF1D2" strokeWidth="3" />
          <path d="m43 13 2-5m3 10 5-3" className={styles.detail} />
        </> : icon === "tree" ? (
          <g>
      <circle cx="43" cy="17" r="11" fill="#E3A951" stroke="none"/>
      <path d="M3 35 19 15l8 9L34 16l25 23" fill="#B2C7C4" stroke="none"/>
      <path d="M5 48Q24 38 59 45v5H5" fill="#91AE88" stroke="none"/>
      <path d="M10 47v-9M5 37l4-9H7l4-8 5 9h-3l4 8zM53 46V33m-6 1 4-7h-2l4-7 4 7h-2l4 7z" fill="#549083"/>
      <path d="M4 31q22-7 56 1v5Q31 29 4 36Z" fill="#C58153"/>
      <path d="m18 35 12 8 13-9m-17 1 4 8 3-9m-3 9v7M4 28q32-7 56 1M9 27v3m8-4v3m8-4v3m8-3v3m8-3v4m8-2v3m8-2v3M3 50h57"/>
      </g>
        ) : <>
          <ellipse cx="32" cy="47" rx="20" ry="4" fill="#F2D4AF" />
          <path d="M32 46C28 41 15 29 15 20a17 17 0 0 1 34 0c0 9-13 21-17 26Z" fill="#DB7955" />
          <circle cx="32" cy="20" r="7" fill="#FFEBCD" />
        </>}
      </svg>
    )}
  </span>;
}
