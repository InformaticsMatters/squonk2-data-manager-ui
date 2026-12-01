// PROTOTYPE — throwaway. Floating bar that cycles a `?variant=` search param. Never ships: it renders
// nothing in production builds.
import { useEffect } from "react";

import { Box, IconButton, Typography } from "@mui/material";
import { useRouter } from "next/router";

export interface PrototypeVariant {
  key: string;
  name: string;
}

export const usePrototypeVariant = (variants: readonly PrototypeVariant[]) => {
  const router = useRouter();
  const requested = router.query.variant;
  return variants.find((variant) => variant.key === requested) ?? variants[0];
};

export const PrototypeSwitcher = ({ variants }: { variants: readonly PrototypeVariant[] }) => {
  const router = useRouter();
  const current = usePrototypeVariant(variants);
  const index = variants.indexOf(current);

  const go = (step: number) => {
    const next = variants[(index + step + variants.length) % variants.length];
    void router.replace({ query: { ...router.query, variant: next.key } }, undefined, {
      shallow: true,
      scroll: false,
    });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, [contenteditable]")) {
        return;
      }
      if (event.key === "ArrowLeft") {
        go(-1);
      } else if (event.key === "ArrowRight") {
        go(1);
      }
    };
    globalThis.addEventListener("keydown", onKey);
    return () => globalThis.removeEventListener("keydown", onKey);
  });

  if (process.env.NODE_ENV === "production") {
    return null;
  }

  return (
    <Box
      sx={{
        alignItems: "center",
        bgcolor: "#111",
        borderRadius: 99,
        bottom: 24,
        boxShadow: 8,
        color: "#fff",
        display: "flex",
        gap: 1,
        left: "50%",
        position: "fixed",
        px: 1,
        py: 0.5,
        transform: "translateX(-50%)",
        zIndex: 2000,
      }}
    >
      <IconButton aria-label="Previous variant" sx={{ color: "inherit" }} onClick={() => go(-1)}>
        ←
      </IconButton>
      <Typography sx={{ fontFamily: "monospace", minWidth: 220, textAlign: "center" }}>
        {current.key} ({current.name}) · {index + 1}/{variants.length}
      </Typography>
      <IconButton aria-label="Next variant" sx={{ color: "inherit" }} onClick={() => go(1)}>
        →
      </IconButton>
    </Box>
  );
};
