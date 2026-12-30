import type { ReactNode } from "react";
import { Scroll } from "./scroll";

/** Long reading: a scooter rides along the foot of the screen and reaches the end with the reader. */
export const ReadingRoad = ({ children }: { children: ReactNode }) => <Scroll as="div" className="reading relative">{children}<div className="reading-road pointer-events-none sticky bottom-0 z-20 hidden h-11 moving:block" aria-hidden="true"><i className="scooter reading-rider absolute -bottom-3 block w-14" /></div></Scroll>;
