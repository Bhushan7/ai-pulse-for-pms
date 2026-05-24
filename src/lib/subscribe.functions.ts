import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const schema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
});

export const subscribeToNewsletter = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => schema.parse(input))
  .handler(async ({ data }) => {
    const { error } = await supabaseAdmin
      .from("subscribers")
      .insert({ email: data.email });

    if (error) {
      if (error.code === "23505") {
        return { ok: true, alreadySubscribed: true };
      }
      console.error("Subscribe error:", error);
      throw new Error("Could not subscribe right now. Please try again.");
    }
    return { ok: true, alreadySubscribed: false };
  });
