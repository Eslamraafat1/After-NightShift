"use client";
import type { ComponentProps } from "react";
import { Link } from "@/i18n/routing";
import { useMoved } from "./near";

/** A link on the first screen. It fetches its page ahead only after the visitor's first move, because until then the screen itself needs the line. */
export function Go(props: ComponentProps<typeof Link>) { return <Link prefetch={useMoved() ? undefined : false} {...props} />; }
