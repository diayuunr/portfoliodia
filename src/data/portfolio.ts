/**
 * Single source of truth for all portfolio content.
 *
 * Extracted verbatim from the original Vite site (diayuunr/diayu-s-digital-canvas).
 * Images live in /public/images/projects and are referenced by public URL so they
 * can be used both by <Image /> and as Three.js textures.
 */

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

export type SocialPlatform = "github" | "linkedin" | "instagram" | "email" | "phone" | "location";

export interface SocialLink {
  platform: SocialPlatform;
  label: string;
  href: string;
  /** Whether the link should open in a new tab. */
  external: boolean;
}

export interface Profile {
  fullName: string;
  shortName: string;
  handle: string;
  /** Wordmark used in the original navbar. */
  logoText: string;
  role: string;
  location: string;
  university: string;
  /** Short hero paragraph. */
  tagline: string;
  /** Long-form "about me" paragraphs. */
  bio: readonly string[];
  quote: string;
  values: readonly string[];
  favicon: string;
  seoDescription: string;
  /**
   * Optional rigged avatar for the hero, e.g. "/models/diayu.glb" (file in /public/models).
   * When unset, or if the file fails to load, a built-in primitive avatar is rendered.
   */
  avatarModel?: string;
}

export interface Highlight {
  /** Matches a lucide-react icon name so the UI can map it. */
  icon: "Code2" | "Heart" | "Users";
  title: string;
  description: string;
}

export interface SkillCategory {
  id: "programming" | "frameworks" | "tools" | "spoken";
  title: string;
  skills: readonly string[];
}

export interface Role {
  title: string;
  period: string;
  description: string;
}

export interface Experience {
  organization: string;
  period?: string;
  roles: readonly Role[];
}

export interface ProjectImage {
  src: string;
  alt: string;
  /** Optional framing mode; defaults to "cover". Use "contain" for ultrawide or portrait screens. */
  fit?: "cover" | "contain";
}

/** Gallery category; the filter tabs on /projects are derived from these values. */
export type ProjectCategory = "Web Development" | "Mobile App" | "UI/UX & Design" | "AI / Data";

export interface ProjectMetric {
  /** Concise metric or achievement highlight, e.g. "1st Place", "100+ Users", "3 AI Agents". */
  value: string;
  /** Short context label displayed underneath the value. */
  label: string;
}

export interface Project {
  slug: string;
  category: ProjectCategory;
  title: string;
  role: string;
  duration: string;
  description: string;
  tech: readonly string[];
  liveUrl?: string;
  codeUrl?: string;
  /** Status badge, e.g. "Ongoing". */
  status?: string;
  image: ProjectImage;
  /** Additional screenshots preserved from the original assets folder. */
  gallery?: readonly ProjectImage[];
  /** Key features, paraphrased from the description. */
  features?: readonly string[];
  /** Scannable outcomes, scale, or competition highlights shown in the museum drawer. */
  metrics?: readonly ProjectMetric[];
  /** Key technical, UX, or leadership takeaways learned from building the project. */
  learnings?: readonly string[];
  featured: boolean;
}

export interface Achievement {
  title: string;
  organization?: string;
  description?: string;
  highlights?: readonly string[];
  kind: "award" | "competition" | "tech-competition";
}

export interface VolunteerItem {
  title: string;
  location: string;
  date: string;
  description: string;
}

export interface ContactInfo {
  heading: string;
  intro: string;
  email: string;
  /** Kept from the original source, where it was hidden from the UI. */
  phone: { display: string; href: string; visible: false };
  location: string;
}

export interface Extras {
  spotifyPlaylistEmbed: string;
  footerCredit: string;
  copyright: string;
}

export interface Portfolio {
  profile: Profile;
  highlights: readonly Highlight[];
  socials: readonly SocialLink[];
  skills: readonly SkillCategory[];
  experience: readonly Experience[];
  projects: readonly Project[];
  achievements: readonly Achievement[];
  volunteer: readonly VolunteerItem[];
  contact: ContactInfo;
  extras: Extras;
  /** Original assets not referenced by any section, kept so nothing is lost. */
  unusedAssets: readonly string[];
}

/* -------------------------------------------------------------------------- */
/*                                   Content                                  */
/* -------------------------------------------------------------------------- */

const IMG = "/images/projects";

export const profile: Profile = {
  fullName: "Diayu Nur Aini",
  shortName: "Diayu",
  handle: "diayuunr",
  logoText: "<inidiayu />",
  role: "Front-End Developer | Computer Science Student",
  location: "Yogyakarta, Indonesia",
  university: "Universitas Gadjah Mada",
  tagline:
    "I am a Sophomore Undergraduate Computer Science student at Universitas Gadjah Mada with a strong passion for web development and community impact. I enjoy building websites and mobile applications while continuously improving my technical and leadership skills.",
  bio: [
    "I am currently pursuing a Bachelor's degree in Computer Science at Universitas Gadjah Mada. I have a strong interest in front-end development, modern web technologies, and building impactful digital products.",
    "Through various technical organizations and projects, I have gained experience in building web applications, collaborating in development teams, and leading learning initiatives for fellow developers.",
    "Beyond technical skills, I value empathy, fairness, teamwork, and gratitude in the way I work and interact with others.",
  ],
  quote: "Enjoy every step you take and never let opportunities pass you by.",
  values: ["Empathy", "Fairness", "Teamwork", "Gratitude"],
  favicon: "/gajah.png",
  avatarModel: undefined,
  seoDescription:
    "Portfolio of Diayu Nur Aini, Computer Science student and Front-End Developer at Universitas Gadjah Mada.",
};

export const highlights: readonly Highlight[] = [
  {
    icon: "Code2",
    title: "Developer",
    description: "Building modern, scalable web applications with cutting-edge technologies.",
  },
  {
    icon: "Heart",
    title: "Volunteer",
    description: "Contributing to communities through education and environmental initiatives.",
  },
];

export const socials: readonly SocialLink[] = [
  {
    platform: "linkedin",
    label: "linkedin.com/in/diayunuraini",
    href: "https://linkedin.com/in/diayunuraini",
    external: true,
  },
  {
    platform: "github",
    label: "github.com/diayuunr",
    href: "https://github.com/diayuunr",
    external: true,
  },
  {
    platform: "instagram",
    label: "instagram.com/diayuunr",
    href: "https://instagram.com/diayuunr",
    external: true,
  },
  {
    platform: "email",
    label: "diayunuraini9@gmail.com",
    href: "mailto:diayunuraini9@gmail.com",
    external: false,
  },
];

export const skills: readonly SkillCategory[] = [
  {
    id: "programming",
    title: "Programming Languages",
    skills: ["HTML5", "CSS3", "JavaScript", "TypeScript", "C++"],
  },
  {
    id: "frameworks",
    title: "Frameworks & Libraries",
    skills: ["React.js", "Next.js"],
  },
  {
    id: "tools",
    title: "Tools",
    skills: ["Git", "Figma", "Canva", "Google Workspace", "Microsoft Office"],
  },
  {
    id: "spoken",
    title: "Languages",
    skills: ["Indonesian (Native)", "English (Professional)"],
  },
];

export const experience: readonly Experience[] = [
  {
    organization: "OmahTI – Organisasi Mahasiswa Ahli Teknologi Informasi",
    period: "2024 – Present",
    roles: [
      {
        title: "Senior Staff – Front End Division",
        period: "Dec 2025 – Present",
        description:
          "Worked on several website development projects with real clients. Collaborated with a team to deliver website products that met client requirements.",
      },
      {
        title: "Head of Skill Development Division",
        period: "Dec 2025 – Present",
        description:
          "Coordinated the planning, execution, and evaluation of OmahTI Technical Division training programs, including tutor coordination, training management, documentation, and cross-division collaboration to enhance members’ technical competencies.",
      },
    ],
  },
  {
    organization: "KOMATIK (Komunitas Mahasiswa TIK) UGM",
    roles: [
      {
        title: "Head of Secretariat Division",
        period: "Dec 2025 – Present",
        description:
          "Responsible for managing organizational administration, documentation systems, and ensuring effective information management within the organization.",
      },
    ],
  },
  {
    organization: "KMFM (Keluarga Muslim Fakultas MIPA)",
    roles: [
      {
        title: "Media & Information Division",
        period: "Sep 2025 – Present",
        description:
          "Contributed to digital media development and communication initiatives within the organization, focusing on managing design instagram feeds with Figma and manage the documentation of the organization's activity.",
      },
    ],
  },
  {
    organization: "Tanoto Scholars Association UGM",
    roles: [
      {
        title: "Project Division",
        period: "Feb 2025 – Dec 2025",
        description:
          "Served as the Person in Charge (PIC) for the Road to GAG Community Service activity themed “Little Leaders Project: Healthy, Clever, and Empowered,” in collaboration with children from the Nyala Litera Community at Parangkusumo Beach.",
      },
    ],
  },
];

export const projects: readonly Project[] = [
  {
    slug: "bimbelbeta",
    category: "Web Development",
    title: "BimbelBeta",
    role: "Front-End Developer",
    duration: "Nov 2026 – Dec 2026",
    description:
      "Developing the frontend of a tryout platform that helps Indonesian students prepare for TKA and UTBK. The platform offers timed tryouts with scoring, premium learning content, and an admin console for question writers.",
    tech: ["TanStack Start", "React", "TypeScript", "Tailwind CSS"],
    codeUrl: "https://github.com/bimbelbeta/core",
    status: "Ongoing",
    image: { src: `${IMG}/bimbelbeta.png`, alt: "BimbelBeta tryout platform" },
    gallery: [
      { src: `${IMG}/port-bimbelbeta.png`, alt: "BimbelBeta landing overview" },
      { src: `${IMG}/bimbelbeta-signup.png`, alt: "BimbelBeta sign up page" },
      { src: `${IMG}/bimbelbeta-dashboard.png`, alt: "BimbelBeta student dashboard" },
      { src: `${IMG}/bimbelbeta-tryout.png`, alt: "BimbelBeta timed tryout interface" },
      { src: `${IMG}/bimbelbeta-rank.png`, alt: "BimbelBeta leaderboard and ranking" },
    ],
    features: [
      "Timed tryouts with scoring for TKA and UTBK",
      "Premium learning content",
      "Admin console for question writers",
    ],
    metrics: [
      { value: "2 Exams", label: "TKA & UTBK Prep" },
      { value: "3 Modules", label: "Tryout, Content & Admin" },
      { value: "Ongoing", label: "Active Frontend Build" },
    ],
    learnings: [
      "Building full-stack-ready routes and type-safe frontend architecture with TanStack Start and TypeScript.",
      "Designing timed-exam interfaces (countdowns, scoring, and rankings) that stay clear and calm under test pressure.",
      "Structuring shared UI components that serve both student tryout flows and the question-writer admin console.",
    ],
    featured: true,
  },
  {
    slug: "signify",
    category: "AI / Data",
    title: "SIGNIFY",
    role: "Front-End & UI/UX Developer",
    duration: "Nov 2026",
    description:
      "An AI-powered learning platform built for IT RUSH 2026 that teaches inclusive communication through Indonesian Sign Language (BISINDO) and Braille, set in coastal and tropical forest conservation topics. I shaped the interface architecture and built the 6-dot Braille simulator, word conversion, environmental learning content, mascot and copywriting.",
    tech: ["Next.js", "React", "TypeScript", "Tailwind CSS", "MediaPipe", "TensorFlow.js"],
    liveUrl: "https://it-rush.vercel.app/",
    codeUrl: "https://github.com/crispyrinux/it-rush",
    image: { src: `${IMG}/signify.jpg`, alt: "SIGNIFY BISINDO and Braille learning platform" },
    features: [
      "In-browser BISINDO alphabet recognition with MediaPipe and TensorFlow.js",
      "6-dot Braille simulator with Perkins-style keyboard input",
      "Quizzes, XP, levels, streaks and badges",
      "Eco-learning on coasts, mangroves and tropical forests",
    ],
    metrics: [
      { value: "2 Modes", label: "BISINDO & 6-Dot Braille" },
      { value: "In-Browser", label: "Real-Time MediaPipe + TF.js" },
      { value: "IT RUSH '26", label: "Competition Build" },
    ],
    learnings: [
      "Running real-time hand-landmark and gesture recognition directly in the browser using MediaPipe and TensorFlow.js.",
      "Translating physical Perkins-style 6-dot Braille keyboard input into an approachable interactive web simulator.",
      "Blending accessibility, gamification (XP, streaks, badges), and mascot-driven storytelling to keep eco-learning engaging.",
    ],
    featured: true,
  },
  {
    slug: "gardu",
    category: "AI / Data",
    title: "Gardu",
    role: "Front-End & UI Developer",
    duration: "Sep 2026 – Oct 2026",
    description:
      "A community awareness web app for the Trunojoyo Creative Competition (TCC) 2026 Vibe Code track that helps residents and students in Yogyakarta stay safe from street crime (klitih) through anonymous reports, AI-predicted risk zones and safer route checks. I owned the frontend and UI.",
    tech: ["Next.js", "TypeScript", "Tailwind CSS", "shadcn/ui", "Framer Motion", "FastAPI", "Gemini API", "Supabase"],
    liveUrl: "https://gardu-tcc.vercel.app/",
    codeUrl: "https://github.com/diayuunr/gardu-tcc",
    image: { src: `${IMG}/gardu-landing-page.jpeg`, alt: "Gardu community safety app landing page", fit: "contain" },
    gallery: [
      { src: `${IMG}/gardu-heatmap.jpeg`, alt: "Gardu risk heatmap dashboard", fit: "contain" },
      { src: `${IMG}/gardu-cekrute.jpeg`, alt: "Gardu safe route check", fit: "contain" },
    ],
    features: [
      "Anonymous incident reports, no account needed",
      "Interactive risk heatmap by area and time",
      "Safe-route check between two points",
      "Three AI agents for report verification, risk prediction and route advice",
    ],
    metrics: [
      { value: "1st Place", label: "TCC 2026 Vibe Code Winner" },
      { value: "3 AI Agents", label: "Verify, Risk & Safe Route" },
      { value: "0 Login", label: "Anonymous Incident Reports" },
    ],
    learnings: [
      "Designing high-trust, low-friction safety flows so residents can submit anonymous reports in seconds without account barriers.",
      "Presenting spatial-temporal risk heatmaps and route safety checks clearly for quick decision-making.",
      "Integrating responsive Next.js and Framer Motion interfaces smoothly with multi-agent FastAPI, Gemini API, and Supabase backends.",
    ],
    featured: true,
  },
  {
    slug: "lost-n-found",
    category: "Web Development",
    title: "Lost & Found Management System",
    role: "Full-Stack Developer",
    duration: "May 2026",
    description:
      "A full-stack Lost and Found Management System built with PHP and MySQL as a final project for the Software Engineering Workshop course. Features public item browsing and detail pages alongside an authenticated admin dashboard supporting full CRUD operations to add, edit, manage, and remove reported items.",
    tech: ["PHP", "MySQL", "CSS", "Docker"],
    codeUrl: "https://github.com/diayuunr/lost-n-found",
    image: { src: `${IMG}/lost-n-found-landing.jpg`, alt: "Lost and Found Management System landing page" },
    gallery: [
      { src: `${IMG}/lost-n-found-list.jpg`, alt: "Lost and Found item catalog with search and status filter" },
      { src: `${IMG}/lost-n-found-detail.jpg`, alt: "Lost and Found item detail and claim instructions" },
    ],
    features: [
      "Full CRUD item management (add, edit, manage, and delete)",
      "Public lost & found catalog with search and status filter (Semua, Tersedia, Diambil)",
      "Item detail view with location, date found, and claim instructions",
      "Authenticated admin dashboard backed by MySQL and Docker",
    ],
    metrics: [
      { value: "Full CRUD", label: "End-to-End Item Lifecycle" },
      { value: "3 Statuses", label: "Semua, Tersedia & Diambil" },
      { value: "Dockerized", label: "PHP & MySQL Stack" },
    ],
    learnings: [
      "Owning the full request lifecycle from relational MySQL schema design to server-rendered PHP pages.",
      "Separating public catalog search and filtering from authenticated admin CRUD workflows cleanly.",
      "Containerizing the PHP and MySQL stack with Docker for reproducible local development.",
    ],
    featured: true,
  },
  {
    slug: "sosiomap",
    category: "Mobile App",
    title: "Sosiomap Mobile App",
    role: "Front-End Developer",
    duration: "Mar 2026 – May 2026",
    description:
      "Responsible for developing the entire mobile application UI, leading the team, and managing the deployment process. Sosiomap is a tax region profiling application with interactive maps for location-based data visualization and analysis.",
    tech: ["React Native", "Expo", "NativeWind"],
    liveUrl: "https://drive.google.com/file/d/1-ILo9H1ds_PR4QvO0XbPJvXyHrnRi6Cx/view?usp=drive_link",
    codeUrl: "https://github.com/diayuunr/sosiomap-mobapp",
    image: { src: `${IMG}/port-sosiomap.png`, alt: "Sosiomap mobile app" },
    gallery: [
      { src: `${IMG}/sosiomap-filter.png`, alt: "Sosiomap interactive map filters", fit: "contain" },
      { src: `${IMG}/sosiomap-detail-peek.png`, alt: "Sosiomap region detail bottom sheet", fit: "contain" },
      { src: `${IMG}/sosiomap-laporan.png`, alt: "Sosiomap tax region report screen", fit: "contain" },
    ],
    features: [
      "Interactive maps for location-based data",
      "Tax region profiling and analysis",
      "Full mobile UI, team lead and deployment",
    ],
    metrics: [
      { value: "100% UI", label: "Owned Entire Mobile UI" },
      { value: "Team Lead", label: "Led Team & Deployment" },
      { value: "Map-First", label: "Tax Region Profiling" },
    ],
    learnings: [
      "Building responsive mobile-first layouts, filters, and bottom-sheet interactions using React Native, Expo, and NativeWind.",
      "Simplifying dense location-based tax profiling data into scannable mobile map screens and reports.",
      "Balancing hands-on UI engineering with team coordination and end-to-end app deployment.",
    ],
    featured: true,
  },
  {
    slug: "studentsxceos-revamp",
    category: "Web Development",
    title: "StudentsxCEOs Web Revamp",
    role: "Front-End Developer",
    duration: "Feb 2026 – Mar 2026",
    description:
      "Rolled as a Technical lead who handled the frontend development for the website revamp. Worked collaboratively with a team of students to enhance the user experience and modernize the design.",
    tech: ["Next.js", "TypeScript", "Tailwind CSS"],
    liveUrl: "https://studentsxceos-revamp.vercel.app/",
    codeUrl: "https://github.com/diayuunr/studentsxceos-revamp",
    image: { src: `${IMG}/port-sxc1.png`, alt: "StudentsxCEOs website revamp" },
    gallery: [{ src: `${IMG}/port-sxc.png`, alt: "StudentsxCEOs website screenshot" }],
    features: [
      "Technical lead for the frontend",
      "Modernized design and user experience",
      "Built collaboratively with a student team",
    ],
    metrics: [
      { value: "Tech Lead", label: "Front-End Technical Lead" },
      { value: "Full Revamp", label: "Modernized UI & UX" },
      { value: "Team Build", label: "Student Dev Collaboration" },
    ],
    learnings: [
      "Leading frontend technical decisions, code structure, and task delegation across a collaborative student engineering team.",
      "Translating an existing student organization's identity into a modernized, faster Next.js and TypeScript website.",
    ],
    featured: true,
  },
  {
    slug: "quranic-personality-test",
    category: "Web Development",
    title: "Quranic Personality Test",
    role: "Front-End Developer",
    duration: "Dec 2025 – Feb 2026",
    description:
      "Developed the landing page and authentication pages (login and register) for an online personality assessment platform. Focused on building a responsive and user-friendly interface.",
    tech: ["Next.js", "TypeScript", "Tailwind CSS"],
    liveUrl: "https://quranic-personality-test.vercel.app",
    codeUrl: "https://github.com/Arnold-XV/project-htq",
    image: { src: `${IMG}/port-htq.png`, alt: "Quranic Personality Test landing page" },
    features: [
      "Landing page",
      "Login and register pages",
      "Responsive, user-friendly interface",
    ],
    metrics: [
      { value: "3 Core Flows", label: "Landing, Login & Register" },
      { value: "Responsive", label: "Mobile & Desktop Ready" },
      { value: "Next.js + TS", label: "Type-Safe Frontend" },
    ],
    learnings: [
      "Crafting welcoming onboarding and authentication screens (landing, login, and registration) with clear hierarchy and responsive behavior.",
      "Keeping form layouts and visual spacing consistent across desktop and mobile viewports with Tailwind CSS.",
    ],
    featured: true,
  },
  {
    slug: "omahti-academy",
    category: "Web Development",
    title: "OmahTI Academy",
    role: "Front-End Developer",
    duration: "June 2025 – Aug 2025",
    description:
      "Contributed to the development of authentication features including login, registration, and forgot password functionality for an online technical bootcamp platform. The platform supported over 100 active users during the bootcamp.",
    tech: ["Next.js", "TypeScript", "Tailwind CSS"],
    liveUrl: "https://oti-academy2025-dev.vercel.app/",
    codeUrl: "https://github.com/muddglobb/oti_academy2025_dev",
    image: { src: `${IMG}/port-odemy.jpg`, alt: "OmahTI Academy bootcamp platform" },
    features: [
      "Login and registration",
      "Forgot-password flow",
      "Supported 100+ active bootcamp users",
    ],
    metrics: [
      { value: "100+ Users", label: "Active Bootcamp Learners" },
      { value: "3 Auth Flows", label: "Login, Register & Reset" },
      { value: "Production", label: "Live Bootcamp Platform" },
    ],
    learnings: [
      "Shipping reliable authentication flows (login, registration, and forgot-password) used in production by over 100 active bootcamp participants.",
      "Collaborating in a shared multi-developer OmahTI codebase with clean Git workflows and consistent component conventions.",
    ],
    featured: true,
  },
  {
    slug: "satunama",
    category: "Web Development",
    title: "Satunama.id Web",
    role: "Front-End Developer",
    duration: "2024",
    description:
      "This is my first ever website built with vanilla HTML CSS Javascript, helping my sister to make the website for their business. The website helped increase their online presence and attract more customers.",
    tech: ["HTML", "CSS", "JavaScript"],
    liveUrl: "https://diayuunr.github.io/satunama.id/",
    codeUrl: "https://github.com/diayuunr/satunama.id",
    image: { src: `${IMG}/port-satunama.png`, alt: "Satunama.id business website" },
    features: [
      "First website, built with vanilla HTML/CSS/JS",
      "Made for a family business",
      "Grew their online presence",
    ],
    metrics: [
      { value: "1st Website", label: "Built from Scratch" },
      { value: "Vanilla Stack", label: "Pure HTML, CSS & JS" },
      { value: "Real Client", label: "Family Business Presence" },
    ],
    learnings: [
      "Mastering core web fundamentals—semantic HTML, responsive CSS layout, and vanilla JavaScript DOM interactions—before adopting frameworks.",
      "Translating real small-business goals into a live website that strengthened online visibility and customer reach.",
    ],
    featured: false,
  },
];

export const achievements: readonly Achievement[] = [
  {
    title: "TELADAN 2025 Scholarship Awardee",
    organization: "Tanoto Foundation",
    description:
      "Selected as a scholar of the prestigious TELADAN leadership scholarship program aimed at developing future leaders.",
    highlights: [
      "The Warrior Award – Top 10 out of 204 scholars for 3 consecutive Chapters (The Weapon, The Self, and The Discovery)",
    ],
    kind: "award",
  },
  {
    title: "Winner – Infographic Journalism Competition (INCOM) 2025",
    organization: "Universitas Bengkulu",
    kind: "competition",
  },
  {
    title: "Winner – Trunodjoyo Creative Competition 2026 (Vibe Code)",
    organization: "Universitas Trunodjoyo Madura",
    kind: "tech-competition",
  },
  {
    title: "Runner Up – AGRIFUTURE 2026 Infographic Competition",
    organization: "Universitas Sumatera Utara",
    kind: "competition",
  },
  {
    title: "2nd Runner Up - DEMAND 7.0 Infographic Competition 2026",
    organization: "Universitas Jambi",
    kind: "competition",
  },
  {
    title: "2nd Runner Up – Infographic Competition GRAVITASI 2025",
    organization: "Universitas Sumatera Utara",
    kind: "competition",
  },
  {
    title: "3rd Runner Up – ANAVA #20 Infographic Competition 2026",
    organization: "Universitas Gadjah Mada",
    kind: "competition",
  },
  {
    title: "Best Volunteer – Manapak Bumi Banua 2025",
    description:
      "Awarded for outstanding contribution during national volunteer service that was held in South Kalimantan.",
    kind: "award",
  },
];

export const volunteer: readonly VolunteerItem[] = [
  {
    title: "Manapak Bumi Banua – Borneo Mengabdi",
    location: "South Kalimantan",
    date: "Jan 2025",
    description:
      "Selected as a Fully Funded on National Volunteer Program. Conducted environmental and educational programs in Loksado Village, South Kalimantan, including recycling education and environmental awareness activities. Awarded Best Volunteer for outstanding contribution during the program.",
  },
  {
    title: "Ekspedisi Penjuru Negeri 2 - Lingkar Cakrawala",
    location: "Gili Ketapang",
    date: "Feb 2024",
    description:
      "Selected as a Fully Funded on National Volunteer Program. Participated in a national community service program focusing on literacy education and environmental awareness in Gili Ketapang Island.",
  },
  {
    title: "Aksi Relawan Quick 2 – Silaq",
    location: "Lombok",
    date: "Jan 2024",
    description:
      "Selected as a Fully Funded on National Volunteer Program. Implemented community empowerment initiatives including literacy education and local product branding.",
  },
  {
    title: "Insani Mengabdi 2 – Berdaya Insani",
    location: "Lembang",
    date: "Aug 2023",
    description:
      "Selected as a Fully Funded on National Volunteer Program. Implemented community empowerment initiatives including literacy education and environmental awareness programs.",
  },
];

export const contact: ContactInfo = {
  heading: "Get in Touch",
  intro:
    "I'm always open to collaborations, learning opportunities, and exciting development projects. Feel free to reach out!",
  email: "diayunuraini9@gmail.com",
  phone: { display: "+62 815 6848 8262", href: "tel:+6281568488262", visible: false },
  location: "Yogyakarta, Indonesia",
};

export const extras: Extras = {
  spotifyPlaylistEmbed:
    "https://open.spotify.com/embed/playlist/2ugHZxDlTuMiCVh01wzc1A?utm_source=generator&si=4366df5860614b98",
  footerCredit: "Built with love by diayuunr",
  copyright: "© 2026 All rights reserved.",
};

export const unusedAssets: readonly string[] = [`${IMG}/inspektor.png`, "/placeholder.svg"];

export const portfolio: Portfolio = {
  profile,
  highlights,
  socials,
  skills,
  experience,
  projects,
  achievements,
  volunteer,
  contact,
  extras,
  unusedAssets,
};

export default portfolio;
