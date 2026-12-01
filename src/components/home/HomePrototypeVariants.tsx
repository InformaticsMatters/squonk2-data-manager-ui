// PROTOTYPE — throwaway. Three structurally different home pages, switched on `/?variant=`.
// Screenshots are borrowed from the docs as placeholders. Not production code: no tests, no
// iconography records, copy is draft.
//
// Who lands on Home, and what each needs:
// - a signed-out visitor: what this is, what it can do, how to get access, where the docs are;
// - a signed-in user: get back to work — recent projects, start something, notices (MOTD).
// A: hero/landing — leads with the pitch, built for the visitor.
// B: dashboard — leads with actions and recents, built for the returning user.
// C: showcase — a scrolling feature story, one screenshot per workspace section.
import { type ReactNode } from "react";

import {
  Avatar,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Grid,
  Link as MuiLink,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";

import dataviz from "../../content/docs/assets/dataviz-app.png";
import files from "../../content/docs/assets/files-1.png";
import guidedTour1 from "../../content/docs/assets/guided-tour-1.png";
import jobLaunch from "../../content/docs/assets/job-launch.png";
import jupyter from "../../content/docs/assets/jupyter-lab.png";
import manage from "../../content/docs/assets/manage-1.png";
import results1 from "../../content/docs/assets/results-1.png";
import results2 from "../../content/docs/assets/results-2.png";
import { docsNode } from "../../content/docs/manifest";
import { authClient } from "../../lib/auth-client";
import { AuthButton } from "../auth/AuthButton";
import { DocsIndexList } from "../DocsIndexList";
import {
  AddIcon,
  ApplicationIcon,
  DatasetIcon,
  DocumentationIcon,
  ExternalLinkIcon,
  FilesIcon,
  InfoIcon,
  JobIcon,
  MoleculeIcon,
  NextIcon,
  ProjectIcon,
  ResultsIcon,
  RunIcon,
  WorkflowIcon,
} from "../icons";
import { Motd } from "../Motd";
import { AuthenticatedHomeRecents } from "./AuthenticatedHomeRecents";

// ---------------------------------------------------------------------------------------------
// Shared bits (content only — each variant owns its own layout)

const capabilities = [
  {
    icon: <MoleculeIcon />,
    text: "Select molecules by property or similarity, and generate 3D conformers",
  },
  { icon: <MoleculeIcon />, text: "Target-based virtual screening, e.g. docking" },
  { icon: <MoleculeIcon />, text: "Ligand-based virtual screening, e.g. 3D shape comparison" },
  { icon: <MoleculeIcon />, text: "Calculate, predict and filter on molecular properties" },
  { icon: <JobIcon />, text: "Run predictive ADMET models" },
  { icon: <ApplicationIcon />, text: "Explore data in Jupyter notebooks and Squonk Viz" },
];

const resources = [
  { href: "https://discourse.squonk.it/c/about-squonk/9", label: "About Squonk" },
  {
    href: "https://discourse.squonk.it/c/squonk-data-manager-knowledge-base/14",
    label: "Knowledge base",
  },
  { href: "https://github.com/InformaticsMatters/squonk2-viz-docs", label: "Viz docs" },
];

const Shot = ({ src, alt, tilt }: { src: StaticImageData; alt: string; tilt?: number }) => (
  <Box
    sx={{
      borderRadius: 2,
      boxShadow: 6,
      overflow: "hidden",
      transform: tilt ? `rotate(${tilt}deg)` : undefined,
      bgcolor: "background.paper",
      lineHeight: 0,
    }}
  >
    <Image alt={alt} src={src} style={{ height: "auto", width: "100%" }} />
  </Box>
);

const useSignedIn = () => Boolean(authClient.useSession().data);

const PrimaryCta = ({ size = "large" }: { size?: "large" | "medium" }) =>
  useSignedIn() ? (
    <Button
      component={Link}
      endIcon={<NextIcon />}
      href="/projects"
      size={size}
      variant="contained"
    >
      Open projects
    </Button>
  ) : (
    <AuthButton mode="login" size={size} variant="contained" />
  );

const ResourceLinks = () => (
  <Stack direction="row" sx={{ flexWrap: "wrap", gap: 2 }}>
    {resources.map(({ href, label }) => (
      <MuiLink
        href={href}
        key={href}
        rel="noopener noreferrer"
        sx={{ alignItems: "center", display: "inline-flex", gap: 0.5 }}
        target="_blank"
      >
        {label} <ExternalLinkIcon fontSize="inherit" />
      </MuiLink>
    ))}
  </Stack>
);

// ---------------------------------------------------------------------------------------------
// A — Hero landing

const steps = [
  {
    icon: <FilesIcon />,
    title: "Bring your data",
    body: "Upload files to a project, or attach versioned datasets shared across your unit.",
    shot: files,
  },
  {
    icon: <RunIcon />,
    title: "Run on it",
    body: "Launch jobs, workflows and applications that work where the data already lives.",
    shot: jobLaunch,
  },
  {
    icon: <ResultsIcon />,
    title: "Follow the results",
    body: "Watch every run's progress, logs and outputs, and run it again with a click.",
    shot: results1,
  },
];

// The theme's headings carry a fixed rem line-height, so any heading enlarged past its variant needs
// a unitless line-height alongside, or wrapped lines overlap.
const display = (xs: number, md: number) => ({
  fontSize: { xs, md },
  fontWeight: 800,
  letterSpacing: "-0.02em",
  lineHeight: 1.12,
});

const docsTileIcons = [
  <InfoIcon key="i" />,
  <RunIcon key="r" />,
  <DocumentationIcon key="d" />,
  <JobIcon key="j" />,
];

// Signed out, the tiles are ways into the docs; signed in, they are ways back into the work.
const docsTiles = docsNode("/docs")
  .children.slice(0, 4)
  .map((child, index) => ({
    body: child.blurb,
    href: child.href,
    icon: docsTileIcons[index],
    label: child.title,
  }));

const Tile = ({
  body,
  href,
  icon,
  label,
}: {
  body: string;
  href: string;
  icon: ReactNode;
  label: string;
}) => (
  <Paper
    component={Link}
    elevation={4}
    href={href as never}
    sx={{
      borderRadius: 3,
      color: "inherit",
      display: "flex",
      flexDirection: "column",
      gap: 0.5,
      height: "100%",
      p: 2.5,
      textDecoration: "none",
      transition: "transform 120ms, box-shadow 120ms",
      "&:hover": { boxShadow: 10, transform: "translateY(-3px)" },
    }}
  >
    <Avatar sx={{ bgcolor: "primary.main", mb: 1 }}>{icon}</Avatar>
    <Typography sx={{ fontWeight: 700, fontSize: 16 }}>{label}</Typography>
    <Typography color="text.secondary" variant="body2">
      {body}
    </Typography>
  </Paper>
);

const SectionTitle = ({ children }: { children: ReactNode }) => (
  <Typography component="h2" sx={{ ...display(24, 30), mb: 3 }}>
    {children}
  </Typography>
);

export const VariantA = () => {
  const { data: session } = authClient.useSession();
  const tiles = session ? quickActions : docsTiles;

  return (
    <>
      <Box
        sx={(theme) => ({
          background: `linear-gradient(135deg, ${theme.palette.primary.dark} 0%, ${theme.palette.primary.main} 55%, ${theme.palette.primary.light} 100%)`,
          color: "primary.contrastText",
          // Pulls up under the layout's 4px progress-bar reserve and main's top padding, so the hero
          // meets the nav bar; the progress bar (z-index 1) still draws over it.
          mt: "calc(-16px - 4px)",
          overflow: "hidden",
          pb: { xs: 12, md: 16 },
          pt: { xs: 6, md: 10 },
        })}
      >
        <Container>
          <Grid container spacing={6} sx={{ alignItems: "center" }}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Chip
                label="Squonk 2.0 · Data Manager"
                sx={{ bgcolor: "rgba(255,255,255,0.18)", color: "inherit", mb: 2 }}
              />
              <Typography component="h1" sx={display(36, 54)}>
                {session
                  ? `Welcome back, ${session.user.name.split(" ")[0]}`
                  : "Bring the compute to your data"}
              </Typography>
              <Typography
                sx={{ fontSize: { xs: 16, md: 19 }, lineHeight: 1.5, mt: 2, opacity: 0.92 }}
              >
                {session
                  ? "Pick up a recent project below, or start something new."
                  : "A managed, collaborative environment for scientific workflows like virtual screening — your datasets stay put, and the applications come to them."}
              </Typography>
              <Stack direction="row" sx={{ flexWrap: "wrap", gap: 2, mt: 4 }}>
                <Box sx={{ "& .MuiButton-contained": { bgcolor: "#fff", color: "primary.dark" } }}>
                  <PrimaryCta />
                </Box>
                {session ? (
                  <Button
                    color="inherit"
                    component={Link}
                    href="/projects/new"
                    size="large"
                    startIcon={<AddIcon />}
                    variant="outlined"
                  >
                    New project
                  </Button>
                ) : (
                  <Button
                    color="inherit"
                    component={Link}
                    href="/docs/guided-tour"
                    size="large"
                    variant="outlined"
                  >
                    Take the tour
                  </Button>
                )}
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }} sx={{ display: { xs: "none", md: "block" } }}>
              <Box sx={{ height: 380, position: "relative" }}>
                <Box sx={{ left: 0, position: "absolute", top: 0, width: "80%" }}>
                  <Shot alt="Project files" src={files} tilt={-3} />
                </Box>
                <Box sx={{ bottom: 0, position: "absolute", right: 0, width: "70%" }}>
                  <Shot alt="Results" src={results2} tilt={2} />
                </Box>
              </Box>
            </Grid>
          </Grid>
        </Container>
      </Box>

      {/* Tiles ride up over the hero's bottom edge, so the first actions sit above the fold. */}
      <Container sx={{ mt: { xs: -8, md: -10 }, position: "relative" }}>
        <Grid container spacing={2}>
          {tiles.map((tile) => (
            <Grid key={tile.href} size={{ xs: 6, md: 3 }}>
              <Tile {...tile} />
            </Grid>
          ))}
        </Grid>
      </Container>

      <Container sx={{ py: 6 }}>
        <Motd />
        <AuthenticatedHomeRecents />

        {!session && (
          <Box sx={{ mb: 8 }}>
            <SectionTitle>How it works</SectionTitle>
            <Grid container spacing={4}>
              {steps.map((step, index) => (
                <Grid key={step.title} size={{ xs: 12, md: 4 }}>
                  <Stack direction="row" sx={{ alignItems: "center", gap: 1.5, mb: 1 }}>
                    <Avatar sx={{ bgcolor: "primary.main", fontSize: 16, height: 32, width: 32 }}>
                      {index + 1}
                    </Avatar>
                    <Typography sx={{ fontSize: 18, fontWeight: 700 }}>{step.title}</Typography>
                  </Stack>
                  <Typography color="text.secondary" sx={{ mb: 2, minHeight: 48 }}>
                    {step.body}
                  </Typography>
                  <Shot alt={step.title} src={step.shot} />
                </Grid>
              ))}
            </Grid>
          </Box>
        )}

        {/* Both cards stretch to the row's height, so neither leaves a gap beside the other. */}
        <Grid container spacing={3} sx={{ alignItems: "stretch" }}>
          <Grid size={{ xs: 12, md: 7 }}>
            <Paper sx={{ height: "100%", p: 4 }} variant="outlined">
              <SectionTitle>What you can do</SectionTitle>
              <Grid container spacing={2.5}>
                {capabilities.map(({ icon, text }) => (
                  <Grid key={text} size={{ xs: 12, sm: 6 }}>
                    <Stack direction="row" sx={{ alignItems: "flex-start", gap: 1.5 }}>
                      <Avatar
                        sx={{
                          bgcolor: "action.selected",
                          color: "primary.main",
                          height: 36,
                          width: 36,
                        }}
                      >
                        {icon}
                      </Avatar>
                      <Typography sx={{ pt: 0.75 }}>{text}</Typography>
                    </Stack>
                  </Grid>
                ))}
              </Grid>
            </Paper>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <Paper
              sx={(theme) => ({
                background: `linear-gradient(160deg, ${theme.palette.grey[900]} 0%, ${theme.palette.grey[800]} 100%)`,
                color: "common.white",
                display: "flex",
                flexDirection: "column",
                height: "100%",
                p: 4,
              })}
            >
              <SectionTitle>{session ? "Help and community" : "Want access?"}</SectionTitle>
              <Typography sx={{ opacity: 0.85 }}>
                {session
                  ? "Guides for every workspace, and a knowledge base for questions the guides don't answer."
                  : "The public evaluation site is by invitation. Get in touch to evaluate Squonk or find out more."}
              </Typography>
              <Box sx={{ my: 3 }}>
                {session ? (
                  <Button
                    component={Link}
                    href="/docs"
                    startIcon={<DocumentationIcon />}
                    sx={{ bgcolor: "#fff", color: "grey.900" }}
                    variant="contained"
                  >
                    Documentation
                  </Button>
                ) : (
                  <Button
                    href="mailto:info@informaticsmatters.com"
                    sx={{ bgcolor: "#fff", color: "grey.900" }}
                    variant="contained"
                  >
                    Email info@informaticsmatters.com
                  </Button>
                )}
              </Box>
              <Box sx={{ mt: "auto", "& a": { color: "common.white" } }}>
                <ResourceLinks />
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </>
  );
};

// ---------------------------------------------------------------------------------------------
// B — Dashboard

const quickActions = [
  { href: "/projects", icon: <ProjectIcon />, label: "Projects", body: "Open your work" },
  { href: "/projects/new", icon: <AddIcon />, label: "New project", body: "Start fresh" },
  {
    href: "/datasets",
    icon: <DatasetIcon />,
    label: "Datasets",
    body: "Versioned, shareable data",
  },
  { href: "/docs", icon: <DocumentationIcon />, label: "Docs", body: "Guides and concepts" },
] as const;

const launchables = [
  { icon: <JobIcon />, kind: "Jobs", title: "Score, dock, filter", shot: guidedTour1 },
  { icon: <ApplicationIcon />, kind: "Application", title: "Jupyter notebooks", shot: jupyter },
  { icon: <ApplicationIcon />, kind: "Application", title: "Squonk Viz", shot: dataviz },
  { icon: <WorkflowIcon />, kind: "Workflows", title: "Chain jobs together", shot: jobLaunch },
];

const Rail = ({ title, children }: { title: string; children: ReactNode }) => (
  <Paper sx={{ p: 2 }} variant="outlined">
    <Typography
      color="text.secondary"
      sx={{ fontWeight: 700, letterSpacing: 1, textTransform: "uppercase" }}
      variant="caption"
    >
      {title}
    </Typography>
    {children}
  </Paper>
);

export const VariantB = () => {
  const { data: session } = authClient.useSession();
  return (
    <Container sx={{ py: 4 }}>
      <Grid container spacing={4}>
        <Grid size={{ xs: 12, md: 8.5 }}>
          <Typography component="h1" sx={{ fontWeight: 800 }} variant="h4">
            {session ? `Welcome back, ${session.user.name.split(" ")[0]}` : "Squonk Data Manager"}
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Run scientific workflows on your data in a managed, collaborative environment.
          </Typography>

          <Grid container spacing={2} sx={{ mb: 4 }}>
            {quickActions.map((action) => (
              <Grid key={action.href} size={{ xs: 6, sm: 3 }}>
                <Paper
                  component={Link}
                  href={action.href}
                  sx={{
                    color: "inherit",
                    display: "block",
                    height: "100%",
                    p: 2,
                    textDecoration: "none",
                    transition: "all 120ms",
                    "&:hover": { borderColor: "primary.main", transform: "translateY(-2px)" },
                  }}
                  variant="outlined"
                >
                  <Avatar sx={{ bgcolor: "primary.main", mb: 1.5 }}>{action.icon}</Avatar>
                  <Typography sx={{ fontWeight: 700 }}>{action.label}</Typography>
                  <Typography color="text.secondary" variant="body2">
                    {action.body}
                  </Typography>
                </Paper>
              </Grid>
            ))}
          </Grid>

          <AuthenticatedHomeRecents />

          <Typography component="h2" sx={{ fontWeight: 850 }} variant="h5">
            What you can run
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            Everything launches from a project&apos;s <b>Run</b> section, against that
            project&apos;s files.
          </Typography>
          <Grid container spacing={2}>
            {launchables.map((item) => (
              <Grid key={item.title} size={{ xs: 12, sm: 6 }}>
                <Paper sx={{ overflow: "hidden" }} variant="outlined">
                  <Box
                    sx={{
                      aspectRatio: "16 / 9",
                      bgcolor: "grey.100",
                      overflow: "hidden",
                      position: "relative",
                    }}
                  >
                    <Image
                      fill
                      alt={item.title}
                      src={item.shot}
                      style={{ objectFit: "cover", objectPosition: "top left" }}
                    />
                  </Box>
                  <Stack direction="row" sx={{ alignItems: "center", gap: 1, p: 1.5 }}>
                    {item.icon}
                    <Box>
                      <Typography sx={{ fontWeight: 700 }}>{item.title}</Typography>
                      <Typography color="text.secondary" variant="caption">
                        {item.kind}
                      </Typography>
                    </Box>
                  </Stack>
                </Paper>
              </Grid>
            ))}
          </Grid>
        </Grid>

        <Grid size={{ xs: 12, md: 3.5 }}>
          <Stack sx={{ gap: 2, position: { md: "sticky" }, top: { md: 16 } }}>
            {!session && (
              <Paper sx={{ bgcolor: "primary.main", color: "primary.contrastText", p: 2 }}>
                <Typography sx={{ fontWeight: 700 }}>Sign in to get started</Typography>
                <Typography sx={{ my: 1 }} variant="body2">
                  Access is by invitation — email info@informaticsmatters.com.
                </Typography>
                <AuthButton
                  mode="login"
                  sx={{ bgcolor: "#fff", color: "primary.dark" }}
                  variant="contained"
                />
              </Paper>
            )}
            <Motd />
            <Rail title="Documentation">
              <DocsIndexList href="/docs" />
            </Rail>
            <Rail title="Resources">
              <Box sx={{ mt: 1 }}>
                <ResourceLinks />
              </Box>
            </Rail>
          </Stack>
        </Grid>
      </Grid>
    </Container>
  );
};

// ---------------------------------------------------------------------------------------------
// C — Feature showcase (zig-zag story)

const features = [
  {
    eyebrow: "Files & datasets",
    title: "Your data, in one place",
    body: "Projects hold the files you work on; datasets keep versioned, shareable copies across your unit. Nothing is copied out to run — the compute comes to the data.",
    href: "/docs/how-to/projects/files",
    shot: files,
  },
  {
    eyebrow: "Run",
    title: "Jobs, workflows and applications",
    body: "Pick from a catalogue of jobs — docking, property calculation, conformer generation, ADMET models — fill in a form, and launch.",
    href: "/docs/jobs",
    shot: jobLaunch,
  },
  {
    eyebrow: "Explore",
    title: "Notebooks and visualisation",
    body: "Spin up Jupyter or Squonk Viz against your project's files for interactive analysis.",
    href: "/docs/guided-tour",
    shot: jupyter,
  },
  {
    eyebrow: "Results",
    title: "Every run, accounted for",
    body: "Follow progress, read the logs, and re-run with one click. Outputs land back in the project.",
    href: "/docs/how-to/projects",
    shot: results1,
  },
  {
    eyebrow: "Manage",
    title: "Built for teams",
    body: "Share projects with editors and observers across your organisation, with clear costs per unit.",
    href: "/docs/concepts",
    shot: manage,
  },
] as const;

export const VariantC = () => (
  <Box>
    <Container sx={{ pb: 4, pt: { xs: 6, md: 10 }, textAlign: "center" }}>
      <Typography
        color="primary"
        sx={{ fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" }}
      >
        Squonk Data Manager
      </Typography>
      <Typography
        component="h1"
        sx={{ ...display(32, 46), maxWidth: 800, mx: "auto", mt: 1 }}
        variant="h3"
      >
        Scientific workflows, run where your data lives
      </Typography>
      <Typography color="text.secondary" sx={{ maxWidth: 640, mt: 2, mx: "auto" }} variant="h6">
        Virtual screening and beyond, in a secure, collaborative, Kubernetes-backed environment.
      </Typography>
      <Stack direction="row" sx={{ gap: 2, justifyContent: "center", mt: 4 }}>
        <PrimaryCta />
        <Button component={Link} href="/docs" size="large" variant="outlined">
          Read the docs
        </Button>
      </Stack>
      <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1, justifyContent: "center", mt: 4 }}>
        {features.map((feature, index) => (
          <Chip
            clickable
            component="a"
            href={`#feature-${index}`}
            key={feature.eyebrow}
            label={feature.eyebrow}
          />
        ))}
      </Stack>
    </Container>

    <Container maxWidth="md">
      <Motd />
      <AuthenticatedHomeRecents />
    </Container>

    {features.map((feature, index) => (
      <Box
        id={`feature-${index}`}
        key={feature.title}
        sx={{ bgcolor: index % 2 ? "action.hover" : undefined, py: { xs: 6, md: 10 } }}
      >
        <Container>
          <Grid
            container
            direction={index % 2 ? "row-reverse" : "row"}
            spacing={6}
            sx={{ alignItems: "center" }}
          >
            <Grid size={{ xs: 12, md: 5 }}>
              <Typography
                color="primary"
                sx={{ fontWeight: 700, letterSpacing: 1.5, textTransform: "uppercase" }}
                variant="body2"
              >
                {feature.eyebrow}
              </Typography>
              <Typography sx={{ fontWeight: 800, my: 1 }} variant="h4">
                {feature.title}
              </Typography>
              <Typography color="text.secondary" sx={{ mb: 2 }}>
                {feature.body}
              </Typography>
              <Button component={Link} endIcon={<NextIcon />} href={feature.href}>
                Learn more
              </Button>
            </Grid>
            <Grid size={{ xs: 12, md: 7 }}>
              <Shot alt={feature.title} src={feature.shot} />
            </Grid>
          </Grid>
        </Container>
      </Box>
    ))}

    <Container sx={{ py: 8, textAlign: "center" }}>
      <Typography sx={{ fontWeight: 800 }} variant="h4">
        Ready to try it?
      </Typography>
      <Typography color="text.secondary" sx={{ my: 2 }}>
        Access is currently by invitation. Email{" "}
        <MuiLink href="mailto:info@informaticsmatters.com">info@informaticsmatters.com</MuiLink>.
      </Typography>
      <PrimaryCta />
      <Divider sx={{ my: 4 }} />
      <Stack sx={{ alignItems: "center" }}>
        <ResourceLinks />
      </Stack>
    </Container>
  </Box>
);
