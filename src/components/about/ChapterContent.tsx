import type { ReactNode } from "react";
import { Award, Briefcase, Code2, Globe, GraduationCap, Heart, MapPin, Quote, Trophy, Users } from "lucide-react";
import { experience, highlights, profile, skills, volunteer } from "@/data/portfolio";
import { awards, designTools, designWins, techInProjects, techWins, type ChapterId } from "./chapters";

/** Body content for each chapter, all sourced from src/data/portfolio.ts. */
export default function ChapterContent({ id }: { id: ChapterId }) {
  switch (id) {
    case "about":
      return <AboutMe />;
    case "tech-stack":
      return <TechStack />;
    case "design":
      return <DesignVisuals />;
    case "experience":
      return <ExperienceTimeline />;
  }
}

/* ---------------- Building blocks ---------------- */

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 first:mt-0">
      <h3 className="eyebrow mb-4 text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

function Chips({ items, tone = "default" }: { items: readonly string[]; tone?: "default" | "accent" }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item}
          className={`rounded-full border px-3.5 py-1.5 text-sm ${
            tone === "accent" ? "border-lantern/40 bg-lantern/10 text-foreground" : "border-border bg-surface text-foreground/90"
          }`}
        >
          {item}
        </li>
      ))}
    </ul>
  );
}

const HIGHLIGHT_ICONS = { Code2, Heart, Users } as const;

/* ---------------- 01 About Me ---------------- */

function AboutMe() {
  const spoken = skills.find((s) => s.id === "spoken")?.skills ?? [];
  return (
    <>
      <div className="space-y-4 text-base leading-relaxed text-muted-foreground md:text-[1.05rem]">
        {profile.bio.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>

      <figure className="relative mt-8 rounded-lg border-l-2 border-lantern bg-surface/60 py-5 pl-6 pr-5">
        <Quote aria-hidden size={18} className="absolute right-4 top-4 text-lantern/40" />
        <blockquote className="font-display text-xl italic leading-snug text-foreground">“{profile.quote}”</blockquote>
      </figure>

      <dl className="mt-8 grid gap-3 sm:grid-cols-2">
        <div className="card-warm flex items-center gap-3 p-4">
          <GraduationCap aria-hidden size={18} className="shrink-0 text-lantern" />
          <div>
            <dt className="text-xs text-muted-foreground">Studying at</dt>
            <dd className="text-sm font-medium">{profile.university}</dd>
          </div>
        </div>
        <div className="card-warm flex items-center gap-3 p-4">
          <MapPin aria-hidden size={18} className="shrink-0 text-lantern" />
          <div>
            <dt className="text-xs text-muted-foreground">Based in</dt>
            <dd className="text-sm font-medium">{profile.location}</dd>
          </div>
        </div>
      </dl>

      <Block title="What I bring">
        <ul className="grid gap-3 sm:grid-cols-2">
          {highlights.map((h) => {
            const Icon = HIGHLIGHT_ICONS[h.icon];
            return (
              <li key={h.title} className="card-warm p-5">
                <Icon aria-hidden size={20} className="mb-3 text-lantern" />
                <p className="font-display text-lg">{h.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{h.description}</p>
              </li>
            );
          })}
        </ul>
      </Block>

      <Block title="Values">
        <Chips items={profile.values} tone="accent" />
      </Block>

      {spoken.length > 0 && (
        <Block title="Languages I speak">
          <Chips items={spoken} />
        </Block>
      )}
    </>
  );
}

/* ---------------- 02 Tech Stack ---------------- */

function TechStack() {
  const groups = skills.filter((s) => s.id !== "spoken");
  const maxCount = techInProjects[0]?.count ?? 1;
  return (
    <>
      <p className="text-base leading-relaxed text-muted-foreground md:text-[1.05rem]">
        The tools I reach for when building for the web, and what actually shipped in my projects.
      </p>

      {groups.map((g) => (
        <Block key={g.id} title={g.title}>
          <Chips items={g.skills} tone={g.id === "frameworks" ? "accent" : "default"} />
        </Block>
      ))}

      <Block title="Most used in my projects">
        <ul className="space-y-3">
          {techInProjects.slice(0, 6).map(({ tech, count }) => (
            <li key={tech} className="grid grid-cols-[8.5rem_1fr_auto] items-center gap-3 text-sm">
              <span className="truncate font-mono text-foreground/90">{tech}</span>
              <span className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className="block h-full rounded-full bg-lantern" style={{ width: `${(count / maxCount) * 100}%` }} />
              </span>
              <span className="w-20 text-right text-xs text-muted-foreground">
                {count} project{count === 1 ? "" : "s"}
              </span>
            </li>
          ))}
        </ul>
      </Block>

      {techWins.length > 0 && (
        <Block title="Tech competitions">
          <ol className="space-y-3">
            {techWins.map((a) => (
              <li key={a.title} className="card-warm flex items-start gap-4 p-4">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lantern/15 text-lantern">
                  <Trophy aria-hidden size={17} />
                </span>
                <div>
                  <p className="text-sm font-semibold leading-snug">{a.title}</p>
                  {a.organization && <p className="mt-0.5 text-xs text-muted-foreground">{a.organization}</p>}
                </div>
              </li>
            ))}
          </ol>
        </Block>
      )}
    </>
  );
}

/* ---------------- 03 Design & Visuals ---------------- */

function DesignVisuals() {
  return (
    <>
      <p className="text-base leading-relaxed text-muted-foreground md:text-[1.05rem]">
        Alongside code, I design: social media feeds, infographics and interfaces. My infographic work has placed in{" "}
        <strong className="font-semibold text-foreground">{designWins.length} competitions</strong>.
      </p>

      <Block title="Design tools">
        <Chips items={designTools} tone="accent" />
      </Block>

      <Block title="Competition results">
        <ol className="space-y-3">
          {designWins.map((a) => (
            <li key={a.title} className="card-warm flex items-start gap-4 p-4">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lantern/15 text-lantern">
                <Trophy aria-hidden size={17} />
              </span>
              <div>
                <p className="text-sm font-semibold leading-snug">{a.title}</p>
                {a.organization && <p className="mt-0.5 text-xs text-muted-foreground">{a.organization}</p>}
              </div>
            </li>
          ))}
        </ol>
      </Block>
    </>
  );
}

/* ---------------- 04 Experience ---------------- */

function ExperienceTimeline() {
  return (
    <>
      <Block title="Organizations">
        <ol className="relative space-y-6 border-l border-border pl-6">
          {experience.map((org) => (
            <li key={org.organization} className="relative">
              <span aria-hidden className="absolute -left-[1.85rem] top-1 flex h-3 w-3 rounded-full border-2 border-background bg-lantern" />
              <div className="flex flex-col gap-0.5">
                <h4 className="font-display text-lg leading-snug">{org.organization}</h4>
                {org.period && <span className="font-mono text-xs text-muted-foreground">{org.period}</span>}
              </div>
              <ul className="mt-3 space-y-3">
                {org.roles.map((r) => (
                  <li key={r.title} className="card-warm p-4">
                    <div className="flex flex-col gap-1">
                      <p className="flex items-center gap-2 text-sm font-semibold">
                        <Briefcase aria-hidden size={14} className="shrink-0 text-lantern" />
                        {r.title}
                      </p>
                      <span className="font-mono text-xs text-lantern">{r.period}</span>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{r.description}</p>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Block>

      <Block title="Leadership & volunteering">
        <ul className="space-y-3">
          {volunteer.map((v) => (
            <li key={v.title} className="card-warm p-4">
              <div className="flex flex-col gap-1">
                <p className="text-sm font-semibold">{v.title}</p>
                <span className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                  <Globe aria-hidden size={12} className="shrink-0" />
                  {v.location} · {v.date}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{v.description}</p>
            </li>
          ))}
        </ul>
      </Block>

      <Block title="Awards">
        <ul className="space-y-3">
          {awards.map((a) => (
            <li key={a.title} className="card-warm flex items-start gap-4 p-4">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-lantern/15 text-lantern">
                <Award aria-hidden size={17} />
              </span>
              <div>
                <p className="text-sm font-semibold leading-snug">{a.title}</p>
                {a.organization && <p className="mt-0.5 text-xs text-muted-foreground">{a.organization}</p>}
                {a.description && <p className="mt-1.5 text-sm text-muted-foreground">{a.description}</p>}
                {a.highlights?.map((h) => (
                  <p key={h} className="mt-1.5 text-sm text-foreground/85">
                    {h}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </Block>
    </>
  );
}

