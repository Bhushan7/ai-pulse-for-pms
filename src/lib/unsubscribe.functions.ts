import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export const unsubscribeEmail = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => {
    const schema = z.object({
      email: z.string().trim().toLowerCase().email().max(254),
    });
    return schema.parse(input);
  })
  .handler(async ({ data }) => {
    const { error } = await supabaseAdmin
      .from("subscribers")
      .update({ unsubscribed: true })
      .eq("email", data.email);

    if (error) {
      console.error("Unsubscribe error:", error);
      throw new Error("Could not unsubscribe right now. Please try again.");
    }

    // Always return success — don't reveal whether the email existed or not
    return { ok: true };
  });
