"use client";

import { useRef, useState } from "react";
import { Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { FormField, authInputClass } from "@/components/auth/form-field";
import { authClient, type SessionUser } from "@/lib/auth-client";
import { contact } from "@/lib/site";
import { validateEmail, validateName } from "@/lib/validation";
import { cn } from "@/lib/utils";

const TOPICS = ["General question", "Order or payment", "Selling on PixelMart", "Report a product"] as const;
const MESSAGE_MIN = 20;
const MESSAGE_MAX = 2000;

type Field = "name" | "email" | "subject" | "message";
type Errors = Partial<Record<Field, string>>;
const FIELD_ORDER: Field[] = ["name", "email", "subject", "message"];

/**
 * Contact form. There is no messages API (the brief fixes the database at six collections),
 * so a valid form opens the visitor's email app with the message filled in, addressed to support.
 */
export function ContactForm() {
  const { data } = authClient.useSession();
  const user = data?.user as SessionUser | undefined;

  // Empty means "use the signed-in account's value"; typing replaces it.
  const [edited, setEdited] = useState<{ name?: string; email?: string }>({});
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(TOPICS[0]);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const formRef = useRef<HTMLFormElement>(null);

  const name = edited.name ?? user?.name ?? "";
  const email = edited.email ?? user?.email ?? "";

  const clear = (field: Field) => errors[field] && setErrors((current) => ({ ...current, [field]: undefined }));

  function validate(): Errors {
    const found: Errors = {};
    const nameError = validateName(name);
    if (nameError) found.name = nameError;
    const emailError = validateEmail(email);
    if (emailError) found.email = emailError;
    if (subject.trim().length < 3) found.subject = "Add a short subject (at least 3 characters).";
    const length = message.trim().length;
    if (length === 0) found.message = "Write your message.";
    else if (length < MESSAGE_MIN) found.message = `Add a little more detail (${MESSAGE_MIN - length} more characters).`;
    return found;
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    const first = FIELD_ORDER.find((field) => found[field]);
    if (first) {
      formRef.current?.querySelector<HTMLElement>(`#contact-${first}`)?.focus();
      return;
    }

    const body = [message.trim(), "", "—", `Name: ${name.trim()}`, `Email: ${email.trim()}`, `Topic: ${topic}`].join("\n");
    const href = `mailto:${contact.email}?subject=${encodeURIComponent(`[${topic}] ${subject.trim()}`)}&body=${encodeURIComponent(body)}`;
    window.location.href = href;
    toast.success("Opening your email app with your message.", {
      description: `If nothing opens, email us at ${contact.email}.`,
    });
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <FormField id="contact-name" label="Your name" error={errors.name}>
          {(props) => (
            <Input
              {...props}
              value={name}
              onChange={(e) => {
                setEdited((c) => ({ ...c, name: e.target.value }));
                clear("name");
              }}
              autoComplete="name"
              className={authInputClass}
            />
          )}
        </FormField>
        <FormField id="contact-email" label="Email" error={errors.email}>
          {(props) => (
            <Input
              {...props}
              type="email"
              value={email}
              onChange={(e) => {
                setEdited((c) => ({ ...c, email: e.target.value }));
                clear("email");
              }}
              autoComplete="email"
              placeholder="you@example.com"
              className={authInputClass}
            />
          )}
        </FormField>
      </div>

      <fieldset className="space-y-2.5">
        <legend className="text-sm font-medium">What is it about?</legend>
        <div className="flex flex-wrap gap-2">
          {TOPICS.map((item) => (
            <label key={item} className="cursor-pointer">
              <input
                type="radio"
                name="topic"
                value={item}
                checked={topic === item}
                onChange={() => setTopic(item)}
                className="peer sr-only"
              />
              <span
                className={cn(
                  "inline-flex h-9 items-center rounded-full border bg-card px-3.5 text-sm font-medium transition-colors hover:border-primary/50 hover:bg-accent",
                  "peer-checked:border-primary peer-checked:bg-primary peer-checked:text-primary-foreground",
                  "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring"
                )}
              >
                {item}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <FormField id="contact-subject" label="Subject" error={errors.subject}>
        {(props) => (
          <Input
            {...props}
            value={subject}
            onChange={(e) => {
              setSubject(e.target.value);
              clear("subject");
            }}
            maxLength={120}
            placeholder={topic === "Order or payment" ? "e.g. Download link not working for my order" : "How can we help?"}
            className={authInputClass}
          />
        )}
      </FormField>

      <FormField
        id="contact-message"
        label="Message"
        error={errors.message}
        hint={
          <span className="flex justify-between gap-4">
            <span>For orders, include your order ID or transaction ID.</span>
            <span className="tabular-nums">
              {message.trim().length}/{MESSAGE_MAX}
            </span>
          </span>
        }
      >
        {(props) => (
          <Textarea
            {...props}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              clear("message");
            }}
            maxLength={MESSAGE_MAX}
            rows={6}
            className="min-h-36 rounded-lg px-3.5 py-3 text-base md:text-sm"
          />
        )}
      </FormField>

      <Button type="submit" size="lg" className="h-11 w-full text-base">
        <Mail aria-hidden /> Send message
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        This opens your email app with your message ready to send to {contact.email}.
      </p>
    </form>
  );
}
