import { z } from "zod";

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().trim().url("Invalid push endpoint"),
  keys: z.object({
    p256dh: z.string().trim().min(1, "Missing p256dh key"),
    auth: z.string().trim().min(1, "Missing auth key"),
  }),
});

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().trim().url("Invalid push endpoint"),
});
