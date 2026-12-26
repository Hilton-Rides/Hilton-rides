"use client";

/**
 * Phosphor icons for the Fleet and Services menu entries, keyed by the
 * `NavIconName` stored in `lib/nav/config.ts`.
 *
 * Kept out of the first-load JavaScript (Requirement 24.6): these icons are
 * only drawn inside the desktop dropdown panel and the Mobile_Menu, which
 * render nothing until opened. The dropdown panel loads this module through
 * `NavEntryIcon` and the lazily loaded mobile drawer imports it directly.
 * Per-icon entry points keep the chunk to exactly these icons.
 */
import type { Icon } from "@phosphor-icons/react";
import { AirplaneTilt } from "@phosphor-icons/react/dist/csr/AirplaneTilt";
import { Briefcase } from "@phosphor-icons/react/dist/csr/Briefcase";
import { Bus } from "@phosphor-icons/react/dist/csr/Bus";
import { Car } from "@phosphor-icons/react/dist/csr/Car";
import { CarProfile } from "@phosphor-icons/react/dist/csr/CarProfile";
import { Clock } from "@phosphor-icons/react/dist/csr/Clock";
import { Crown } from "@phosphor-icons/react/dist/csr/Crown";
import { Jeep } from "@phosphor-icons/react/dist/csr/Jeep";
import { Key } from "@phosphor-icons/react/dist/csr/Key";
import { Lightning } from "@phosphor-icons/react/dist/csr/Lightning";
import { Scales } from "@phosphor-icons/react/dist/csr/Scales";
import { SquaresFour } from "@phosphor-icons/react/dist/csr/SquaresFour";
import { SteeringWheel } from "@phosphor-icons/react/dist/csr/SteeringWheel";
import { Taxi } from "@phosphor-icons/react/dist/csr/Taxi";
import { Van } from "@phosphor-icons/react/dist/csr/Van";

import type { NavIconName } from "@/lib/nav/config";

export const NAV_ICONS: Readonly<Record<NavIconName, Icon>> = {
  AirplaneTilt,
  Briefcase,
  Bus,
  Car,
  CarProfile,
  Clock,
  Crown,
  Jeep,
  Key,
  Lightning,
  Scales,
  SquaresFour,
  SteeringWheel,
  Taxi,
  Van,
};
