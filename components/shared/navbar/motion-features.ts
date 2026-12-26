/**
 * Motion features for the navbar's `LazyMotion` boundary, in their own module
 * so webpack splits them out of the first-load bundle (see `navbar.tsx`).
 * `domMax` adds layout animations (`layoutId`) and drag to `domAnimation`.
 */
import { domMax } from "motion/react";

export default domMax;
