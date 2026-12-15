import type { FormState, SaveFailure } from "@/lib/form-state";

/** As the inputs give them: "2026-12-10" and "15:00", on the User's clock. Or blank. */
export type InterviewValues = { date: string; time: string };

export type InterviewSaveFailure = SaveFailure<keyof InterviewValues>;
export type InterviewFormState = FormState<InterviewValues, keyof InterviewValues>;

/** An Interview only exists within its Job Application, so it takes both to find it. */
export type InterviewIds = { applicationId: number; interviewId: number };
