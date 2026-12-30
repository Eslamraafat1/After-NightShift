import { account } from "./account";
import { business } from "./business";
import { desks } from "./desks";
import { importing } from "./importing";
import { integrations } from "./integrations";
import { pulses } from "./pulse";
import { riding } from "./riding";
import { shopping } from "./shopping";
import { working } from "./working";

/** Every address of the API: the server answers from this list, the documentation is written from it and the access test walks through it. */
export const endpoints = [...shopping, ...working, ...riding, ...account, ...business, ...importing, ...desks, ...integrations, ...pulses];
