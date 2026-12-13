export default function LiveWorkspaceBackground() {
  return (
    <div className="briefready-live-scene" aria-hidden="true">
      <div className="briefready-live-scene__orb briefready-live-scene__orb--one" />
      <div className="briefready-live-scene__orb briefready-live-scene__orb--two" />
      <div className="briefready-live-scene__orb briefready-live-scene__orb--three" />
      <div className="briefready-live-scene__ribbon briefready-live-scene__ribbon--one" />
      <div className="briefready-live-scene__ribbon briefready-live-scene__ribbon--two" />
      <svg className="briefready-live-scene__waves" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="briefready-workspace-glass" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.05" />
            <stop offset="45%" stopColor="#8b5cf6" stopOpacity="0.22" />
            <stop offset="72%" stopColor="#38bdf8" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0.04" />
          </linearGradient>
          <linearGradient id="briefready-workspace-shine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.75" />
            <stop offset="100%" stopColor="#c4b5fd" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path className="briefready-live-scene__wave briefready-live-scene__wave--one" fill="url(#briefready-workspace-glass)" d="M-120 260C120 70 330 135 510 280s300 155 490 10 355-205 570-75v180c-175-145-350-20-495 80-210 145-370 75-570-65S155 265-120 450z" />
        <path className="briefready-live-scene__wave briefready-live-scene__wave--two" fill="url(#briefready-workspace-glass)" d="M-160 640c220-190 410-155 600-30s335 185 520 5 355-205 620-70v190c-210-115-350 30-540 140-230 130-410 55-590-45S100 620-160 820z" />
        <path className="briefready-live-scene__wave briefready-live-scene__wave--shine" fill="none" stroke="url(#briefready-workspace-shine)" strokeWidth="3" d="M-70 325c240-185 420-105 600 25s330 155 515 5 300-160 470-55" />
      </svg>
    </div>
  );
}
