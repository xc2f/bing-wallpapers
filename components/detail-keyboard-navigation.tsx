"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

interface DetailKeyboardNavigationProps {
  leftHref?: string;
  rightHref?: string;
}

function shouldIgnoreArrowNavigation(event: KeyboardEvent) {
  if (
    event.defaultPrevented ||
    event.repeat ||
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey
  ) {
    return true;
  }

  if (document.querySelector("dialog:modal")) {
    return true;
  }

  const target = event.target;
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  return (
    target.isContentEditable ||
    Boolean(
      target.closest(
        "input, textarea, select, [role='textbox'], [role='dialog'], .detail-location-map-viewport"
      )
    )
  );
}

export default function DetailKeyboardNavigation({
  leftHref,
  rightHref,
}: DetailKeyboardNavigationProps) {
  const router = useRouter();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (shouldIgnoreArrowNavigation(event)) {
        return;
      }

      if (event.key === "ArrowLeft" && leftHref) {
        event.preventDefault();
        router.replace(leftHref);
        return;
      }

      if (event.key === "ArrowRight" && rightHref) {
        event.preventDefault();
        router.replace(rightHref);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [rightHref, leftHref, router]);

  return null;
}
