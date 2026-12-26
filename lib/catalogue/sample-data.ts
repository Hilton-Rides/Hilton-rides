/**
 * Sample vehicle catalogue (pure data; no I/O). Requirements 13.1-13.4, 13.6, 13.7.
 *
 * Every spec value below was read from the cited source page on the day the
 * dataset was authored. A spec that the source page does not state is omitted
 * (or `null`), never guessed. Spec sources are auto-data.net variant pages,
 * which republish manufacturer homologation data; each vehicle is a specific
 * variant, named in `variant`, so the specs and the source describe the same
 * thing. Passenger capacity, transmission and fuel type are always present
 * (Requirement 13.2).
 *
 * Images are Wikimedia Commons files under licences that allow commercial
 * reuse. The first image of each vehicle is its main display image. Each
 * vehicle has at most five images with pairwise distinct views.
 *
 * Migration 020 is generated from this dataset, keyed on `sampleKey`. It
 * seeded original-file image URLs; migration 021 rewrites those to the
 * thumbnail URLs stored here, so the database and this file match after 021.
 */
import type { ImageAttribution, ImageView } from "@/lib/images/types";

/** Licences that permit commercial reuse (public domain, CC0, CC BY, CC BY-SA). */
export const ALLOWED_LICENCES = [
  "CC0",
  "CC BY 2.0",
  "CC BY 3.0",
  "CC BY 4.0",
  "CC BY-SA 3.0",
  "CC BY-SA 4.0",
] as const;
export type AllowedLicence = (typeof ALLOWED_LICENCES)[number];

export const LICENCE_URLS: Record<AllowedLicence, string> = {
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY 3.0": "https://creativecommons.org/licenses/by/3.0/",
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
};

/** Phase 1 Vehicle_Category names used by the sample catalogue. */
export type SampleCategoryName =
  | "Executive Sedan"
  | "Luxury Sedan"
  | "Premium SUV"
  | "Executive SUV"
  | "Luxury SUV";

export type SampleFuelType = "petrol" | "diesel" | "electric" | "hybrid";
export type SampleTransmission = "automatic" | "manual";

/** Specification keys that carry a source URL. */
export type SpecKey =
  | "passengers"
  | "transmission"
  | "fuelType"
  | "engine"
  | "driveType"
  | "performance";

export interface SpecSource {
  url: string;
  publisher: string;
}

export interface SampleImage {
  /**
   * Standard-width (1280px) upload.wikimedia.org thumbnail of the file, i.e.
   * wikimediaThumbnailUrl(original). Wikimedia rate-limits server-side
   * requests for original files. Migration 020 seeded the originals;
   * migration 021 rewrites them to these URLs.
   */
  url: string;
  view: ImageView;
  attribution: ImageAttribution & { licence: AllowedLicence };
}

export interface SampleVehicle {
  /** Stable idempotency key for migration 020 (vehicles.sample_key). */
  sampleKey: string;
  slug: string;
  brand: string;
  model: string;
  /** Exact variant the specifications and source describe. */
  variant: string;
  year: number;
  categoryName: SampleCategoryName;
  description: string;
  /** Verified (Requirement 13.2). */
  passengers: number;
  transmission: SampleTransmission;
  fuelType: SampleFuelType;
  /** Verified or null (Requirement 13.3); null is stored as an empty value. */
  engine: string | null;
  driveType: string | null;
  luggageCapacity: number | null;
  performance: string | null;
  /** Source page per verified spec (Requirement 13.4). */
  specSources: Partial<Record<SpecKey, SpecSource>>;
  /** Main image first; at most 5; distinct views. */
  images: SampleImage[];
}

const AUTODATA = "auto-data.net";

function sources(url: string, keys: SpecKey[]): Partial<Record<SpecKey, SpecSource>> {
  const out: Partial<Record<SpecKey, SpecSource>> = {};
  for (const k of keys) out[k] = { url, publisher: AUTODATA };
  return out;
}

function image(
  url: string,
  view: ImageView,
  author: string,
  licence: AllowedLicence,
  sourceUrl: string,
): SampleImage {
  return {
    url,
    view,
    attribution: { author, licence, licenceUrl: LICENCE_URLS[licence], sourceUrl },
  };
}

const ALL_SPECS: SpecKey[] = [
  "passengers",
  "transmission",
  "fuelType",
  "engine",
  "driveType",
  "performance",
];
const CORE_SPECS: SpecKey[] = ["passengers", "transmission", "fuelType", "engine", "driveType"];

export const SAMPLE_VEHICLES: SampleVehicle[] = [
  {
    sampleKey: "mercedes-benz-s-class-w223-s350d",
    slug: "mercedes-benz-s-class-s350d-2021",
    brand: "Mercedes-Benz",
    model: "S-Class",
    variant: "S 350 d (W223, 286 Hp) 9G-TRONIC",
    year: 2021,
    categoryName: "Luxury Sedan",
    description:
      "Flagship luxury saloon with a 2.9 L inline-six diesel, nine-speed automatic and rear-wheel drive.",
    passengers: 5,
    transmission: "automatic",
    fuelType: "diesel",
    engine: "2.9 L inline-6 bi-turbo diesel, 286 hp",
    driveType: "Rear-wheel drive",
    luggageCapacity: null,
    performance: "0-100 km/h in 6.4 s",
    specSources: sources(
      "https://www.auto-data.net/en/mercedes-benz-s-class-w223-s-350d-286hp-9g-tronic-41085",
      ALL_SPECS,
    ),
    images: [
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/9/92/2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Front.jpg/1280px-2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Front.jpg",
        "front_exterior",
        "Vauxford",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Front.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c6/2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Rear.jpg/1280px-2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Rear.jpg",
        "rear_exterior",
        "Vauxford",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2022_Mercedes-Benz_S350_L_AMG_Line_Premium_Diesel_Automatic_3.0_Rear.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/a/a1/Mercedes-Benz_S_350_d_W223_black_%281%29.jpg/1280px-Mercedes-Benz_S_350_d_W223_black_%281%29.jpg",
        "side_profile",
        "Damian B Oh",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:Mercedes-Benz_S_350_d_W223_black_(1).jpg",
      ),
    ],
  },
  {
    sampleKey: "toyota-land-cruiser-j300-33d-5-seat",
    slug: "toyota-land-cruiser-300-3-3d-2021",
    brand: "Toyota",
    model: "Land Cruiser 300",
    variant: "Land Cruiser (J300) 3.3d V6 (309 Hp) 4WD Direct Shift, 5 seats",
    year: 2021,
    categoryName: "Executive SUV",
    description:
      "Full-size four-wheel-drive SUV with a 3.3 L twin-turbo V6 diesel and ten-speed automatic.",
    passengers: 5,
    transmission: "automatic",
    fuelType: "diesel",
    engine: "3.3 L V6 twin-turbo diesel, 309 hp",
    driveType: "Four-wheel drive",
    luggageCapacity: null,
    performance: null,
    specSources: sources(
      "https://www.auto-data.net/en/toyota-land-cruiser-j300-3.3d-v6-309hp-4wd-direct-shift-5-seat-45154",
      CORE_SPECS,
    ),
    images: [
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f4/2021_Toyota_Land_Cruiser_300_%28Russia%29_front_view.jpg/1280px-2021_Toyota_Land_Cruiser_300_%28Russia%29_front_view.jpg",
        "front_exterior",
        "Авто Плюс Новости",
        "CC BY 3.0",
        "https://commons.wikimedia.org/wiki/File:2021_Toyota_Land_Cruiser_300_(Russia)_front_view.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/3/3b/2021_Toyota_Land_Cruiser_300_%28Russia%29_rear_view.png/1280px-2021_Toyota_Land_Cruiser_300_%28Russia%29_rear_view.png",
        "rear_exterior",
        "Авто Плюс Новости",
        "CC BY 3.0",
        "https://commons.wikimedia.org/wiki/File:2021_Toyota_Land_Cruiser_300_(Russia)_rear_view.png",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6e/Moscow%2C_Toyota_Land_Cruiser_black%2C_Aug_2026_02.jpg/1280px-Moscow%2C_Toyota_Land_Cruiser_black%2C_Aug_2026_02.jpg",
        "side_profile",
        "Retired electrician",
        "CC0",
        "https://commons.wikimedia.org/wiki/File:Moscow,_Toyota_Land_Cruiser_black,_Aug_2026_02.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/9/98/2021_Toyota_Land_Cruiser_300_%28Colombia%29_interior.png/1280px-2021_Toyota_Land_Cruiser_300_%28Colombia%29_interior.png",
        "interior_dashboard",
        "Autosdeprimera",
        "CC BY 3.0",
        "https://commons.wikimedia.org/wiki/File:2021_Toyota_Land_Cruiser_300_(Colombia)_interior.png",
      ),
    ],
  },
  {
    sampleKey: "lexus-es-xz10-300h",
    slug: "lexus-es-300h-2021",
    brand: "Lexus",
    model: "ES 300h",
    variant: "ES VII (XZ10, facelift 2021) 300h (215 Hp) Hybrid e-CVT",
    year: 2021,
    categoryName: "Executive Sedan",
    description:
      "Refined executive saloon with a 2.5 L petrol full-hybrid system and front-wheel drive.",
    passengers: 5,
    transmission: "automatic",
    fuelType: "hybrid",
    engine: "2.5 L inline-4 petrol full hybrid, 215 hp system output",
    driveType: "Front-wheel drive",
    luggageCapacity: null,
    performance: "0-60 mph in 8.1 s",
    specSources: sources(
      "https://www.auto-data.net/en/lexus-es-vii-xz10-facelift-2021-300h-215hp-hybrid-e-cvt-44613",
      ALL_SPECS,
    ),
    images: [
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6b/2022_Lexus_ES_1.jpg/1280px-2022_Lexus_ES_1.jpg",
        "front_exterior",
        "Calreyn88",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2022_Lexus_ES_1.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/2/20/Lexus_ES_BGV-8966_right_side_on_Xinsheng_South_Road_20200809.jpg/1280px-Lexus_ES_BGV-8966_right_side_on_Xinsheng_South_Road_20200809.jpg",
        "side_profile",
        "玄史生",
        "CC0",
        "https://commons.wikimedia.org/wiki/File:Lexus_ES_BGV-8966_right_side_on_Xinsheng_South_Road_20200809.jpg",
      ),
    ],
  },
  {
    sampleKey: "tesla-model-s-2021-long-range",
    slug: "tesla-model-s-long-range-2021",
    brand: "Tesla",
    model: "Model S",
    variant: "Model S (facelift 2021) Long Range 100 kWh (670 Hp) Dual Motor AWD",
    year: 2021,
    categoryName: "Luxury Sedan",
    description:
      "All-electric luxury liftback with dual motors, all-wheel drive and a single-speed automatic drive unit.",
    passengers: 5,
    transmission: "automatic",
    fuelType: "electric",
    engine: "Dual electric motors, 670 hp system output",
    driveType: "All-wheel drive",
    luggageCapacity: null,
    performance: "0-100 km/h in 3.2 s",
    specSources: sources(
      "https://www.auto-data.net/en/tesla-model-s-facelift-2021-long-range-100-kwh-670hp-dual-motor-awd-42384",
      ALL_SPECS,
    ),
    images: [
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/7/76/2024_Tesla_Model_S_%2899028%29.jpg/1280px-2024_Tesla_Model_S_%2899028%29.jpg",
        "front_exterior",
        "Calreyn88",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2024_Tesla_Model_S_(99028).jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/1/16/%22CEM%22_%2840710503195%29.jpg/1280px-%22CEM%22_%2840710503195%29.jpg",
        "rear_exterior",
        "Dennis Elzinga",
        "CC BY 2.0",
        "https://commons.wikimedia.org/wiki/File:%22CEM%22_(40710503195).jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/Black_Tesla_Model_S_on_N_Jones_Blvd.jpg/1280px-Black_Tesla_Model_S_on_N_Jones_Blvd.jpg",
        "side_profile",
        "Noah Wulf",
        "CC BY-SA 3.0",
        "https://commons.wikimedia.org/wiki/File:Black_Tesla_Model_S_on_N_Jones_Blvd.jpg",
      ),
    ],
  },
  {
    sampleKey: "byd-han-ev-76-9-kwh-awd",
    slug: "byd-han-ev-2020",
    brand: "BYD",
    model: "Han EV",
    variant: "Han EV 76.9 kWh (494 Hp) AWD",
    year: 2020,
    categoryName: "Executive Sedan",
    description:
      "All-electric executive saloon with dual motors, all-wheel drive and a 76.9 kWh battery.",
    passengers: 5,
    transmission: "automatic",
    fuelType: "electric",
    engine: "Dual electric motors, 494 hp system output",
    driveType: "All-wheel drive",
    luggageCapacity: null,
    performance: "0-100 km/h in 3.9 s",
    specSources: sources("https://www.auto-data.net/en/byd-han-ev-76.9-kwh-494hp-awd-45652", ALL_SPECS),
    images: [
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/2023_BYD_Han_3.3s.jpg/1280px-2023_BYD_Han_3.3s.jpg",
        "front_exterior",
        "Calreyn88",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2023_BYD_Han_3.3s.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/7/7e/2023_BYD_Han_3.9S.jpg/1280px-2023_BYD_Han_3.9S.jpg",
        "rear_exterior",
        "Calreyn88",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2023_BYD_Han_3.9S.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/c/cf/2024_BYD_Han.jpg/1280px-2024_BYD_Han.jpg",
        "side_profile",
        "Ssu",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2024_BYD_Han.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b3/2024_BYD_Han_EV_interior.jpg/1280px-2024_BYD_Han_EV_interior.jpg",
        "interior_dashboard",
        "Ethan Llamas",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2024_BYD_Han_EV_interior.jpg",
      ),
    ],
  },
  {
    sampleKey: "changan-uni-k-idd-1-5t",
    slug: "changan-uni-k-idd-2022",
    brand: "Changan",
    model: "UNI-K iDD",
    variant: "UNI-K iDD 1.5T (282 Hp) Plug-in Hybrid Automatic",
    year: 2022,
    categoryName: "Premium SUV",
    description:
      "Crossover SUV with a 1.5 L turbo plug-in hybrid system, automatic transmission and front-wheel drive.",
    passengers: 5,
    transmission: "automatic",
    fuelType: "hybrid",
    engine: "1.5 L inline-4 turbo plug-in hybrid, 282 hp",
    driveType: "Front-wheel drive",
    luggageCapacity: null,
    performance: "0-100 km/h in 8.1 s",
    specSources: sources(
      "https://www.auto-data.net/en/changan-uni-k-idd-1.5t-282hp-plug-in-hybrid-automatic-47020",
      ALL_SPECS,
    ),
    images: [
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b5/Changan_UNI-K_002.jpg/1280px-Changan_UNI-K_002.jpg",
        "front_exterior",
        "Jengtingchen",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:Changan_UNI-K_002.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/d/d0/Moscow%2C_Borisa_Petrovskogo_Street%2C_Changan_UNI-K_AWD%2C_April_2025_04.jpg/1280px-Moscow%2C_Borisa_Petrovskogo_Street%2C_Changan_UNI-K_AWD%2C_April_2025_04.jpg",
        "rear_exterior",
        "Retired electrician",
        "CC0",
        "https://commons.wikimedia.org/wiki/File:Moscow,_Borisa_Petrovskogo_Street,_Changan_UNI-K_AWD,_April_2025_04.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/Changan_UNI-K_004.jpg/1280px-Changan_UNI-K_004.jpg",
        "side_profile",
        "JustAnotherCarDesigner",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:Changan_UNI-K_004.jpg",
      ),
    ],
  },
  {
    sampleKey: "range-rover-l460-swb-p530",
    slug: "range-rover-p530-swb-2021",
    brand: "Range Rover",
    model: "P530 SWB",
    variant: "Range Rover V SWB 4.4 V8 P530 (530 Hp) AWD Automatic",
    year: 2021,
    categoryName: "Luxury SUV",
    description:
      "Flagship luxury SUV with a 4.4 L V8 petrol engine, eight-speed automatic and permanent all-wheel drive.",
    passengers: 5,
    transmission: "automatic",
    fuelType: "petrol",
    engine: "4.4 L V8 petrol, 530 hp",
    driveType: "All-wheel drive",
    luggageCapacity: null,
    performance: "0-100 km/h in 4.6 s",
    specSources: sources(
      "https://www.auto-data.net/en/land-rover-range-rover-v-swb-4.4-v8-p530-530hp-awd-automatic-44918",
      ALL_SPECS,
    ),
    images: [
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/e/ea/2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Front.jpg/1280px-2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Front.jpg",
        "front_exterior",
        "Vauxford",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Front.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/8/8c/2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Rear.jpg/1280px-2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Rear.jpg",
        "rear_exterior",
        "Vauxford",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Rear.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/f/f6/2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Side.jpg/1280px-2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Side.jpg",
        "side_profile",
        "Vauxford",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2023_Land_Rover_Range_Rover_SV_Automatic_4.4_Side.jpg",
      ),
    ],
  },
  {
    sampleKey: "land-rover-defender-110-l663-d250",
    slug: "land-rover-defender-110-d250-2020",
    brand: "Land Rover",
    model: "Defender 110",
    variant: "Defender 110 (L663) 3.0 D250 (249 Hp) Mild Hybrid AWD Automatic",
    year: 2020,
    categoryName: "Premium SUV",
    description:
      "Five-door off-roader with a 3.0 L mild-hybrid inline-six diesel, eight-speed automatic and all-wheel drive.",
    passengers: 5,
    transmission: "automatic",
    fuelType: "diesel",
    engine: "3.0 L inline-6 mild-hybrid diesel, 249 hp",
    driveType: "All-wheel drive",
    luggageCapacity: null,
    performance: "0-100 km/h in 8.3 s",
    specSources: sources(
      "https://www.auto-data.net/en/land-rover-defender-110-l663-3.0-d250-249hp-mild-hybrid-awd-automatic-41214",
      ALL_SPECS,
    ),
    images: [
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/1/11/2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Front.jpg/1280px-2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Front.jpg",
        "front_exterior",
        "Vauxford",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Front.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/2/22/2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Rear.jpg/1280px-2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Rear.jpg",
        "rear_exterior",
        "Vauxford",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Rear.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/c/c7/2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Side.jpg/1280px-2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Side.jpg",
        "side_profile",
        "Vauxford",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2020_Land_Rover_Defender_SE_D240_Automatic_2.0_Side.jpg",
      ),
      image(
        "https://upload.wikimedia.org/wikipedia/commons/thumb/8/85/2020_Land_Rover_Defender_S_Diesel_Automatic_2.0_Interior.jpg/1280px-2020_Land_Rover_Defender_S_Diesel_Automatic_2.0_Interior.jpg",
        "interior_dashboard",
        "Vauxford",
        "CC BY-SA 4.0",
        "https://commons.wikimedia.org/wiki/File:2020_Land_Rover_Defender_S_Diesel_Automatic_2.0_Interior.jpg",
      ),
    ],
  },
];
