import "server-only";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { site } from "@/lib/site";
import { type Fields, topics } from "./fields";

// The SES identity for macondogames.com lives in the same region as the site.
const sesRegion = "ap-south-1";
// SES signs mail from this address with the domain's DKIM key. The live
// site's key belongs to an IAM user allowed to send from this address only.
const sender = `${site.name} Contact <contact@macondogames.com>`;

let client: SESv2Client | undefined;

function recipients() {
  return (process.env.CONTACT_TO ?? "")
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
}

// A crafted request can put line breaks in a field. They must not reach the
// subject, where they would read as new mail headers.
function oneLine(value: string) {
  return value.replace(/[\r\n\t]+/g, " ").trim();
}

function topicLabel(value: string) {
  return topics.find((topic) => topic.value === value)?.label ?? value;
}

// Returns false when the message could not be handed to SES.
export async function deliver(fields: Fields) {
  const to = recipients();
  if (to.length === 0) {
    // Local dev runs without recipients and only notes that a message came
    // in. A live site without them says so, and the form shows the email.
    if (process.env.NODE_ENV !== "production") {
      console.info("Contact form: CONTACT_TO is not set, so the message was not emailed.");
      return true;
    }
    console.error("Contact form: CONTACT_TO is not set.");
    return false;
  }

  const topic = topicLabel(fields.topic);
  const name = oneLine(fields.name);

  client ??= new SESv2Client({ region: sesRegion });

  try {
    await client.send(
      new SendEmailCommand({
        FromEmailAddress: sender,
        Destination: { ToAddresses: to },
        // Reply in the inbox and the answer goes to the visitor.
        ReplyToAddresses: [fields.email],
        Content: {
          Simple: {
            Subject: { Data: `[${topic}] ${name} — macondogames.com`, Charset: "UTF-8" },
            Body: {
              Text: {
                Data: [
                  `Name: ${name}`,
                  `Email: ${fields.email}`,
                  `Topic: ${topic}`,
                  "",
                  fields.message,
                ].join("\n"),
                Charset: "UTF-8",
              },
            },
          },
        },
      }),
    );
    return true;
  } catch (error) {
    // The error names the cause (permissions, an unverified address) without
    // the visitor's message, so it is safe to log.
    console.error("Contact form: SES did not accept the message.", error);
    return false;
  }
}
