// @ts-nocheck
// Disalin apa adanya dari situs Next.js lama (lib/parser.ts, lib/toc.ts,
// lib/functions.ts) supaya HTML artikel, id heading, dan structured data
// FAQPage/HowTo identik dengan yang sudah diindeks Google. Jangan "rapikan"
// logikanya tanpa mengecek ulang hasilnya dengan scripts/check-seo-parity.mjs.

// Parse FAQ sections from markdown content
export function parseFAQSection(content) {
  // First, find the FAQ section
  const faqSectionRegex = /##\s+(FAQ|Frequently Asked Questions|关于)/i;
  const faqSectionMatch = content.match(faqSectionRegex);

  if (!faqSectionMatch) return null;

  // Get the starting index of the FAQ section
  const faqStartIndex = faqSectionMatch.index;

  // Find the next section heading (if any)
  const nextSectionRegex = /\n##\s+/g;
  nextSectionRegex.lastIndex = faqStartIndex + faqSectionMatch[0].length;
  const nextSectionMatch = nextSectionRegex.exec(content);

  // Get the content between FAQ heading and next section (or end of string)
  const endIndex = nextSectionMatch ? nextSectionMatch.index : content.length;
  const faqSection = content.substring(faqStartIndex, endIndex);

  // Now extract questions and answers
  const items = [];
  const qaRegex = /###\s*(.*?)\s*\n([\s\S]*?)(?=###|##|$)/g;
  let qaMatch;

  while ((qaMatch = qaRegex.exec(faqSection)) !== null) {
    // Skip the first match if it's just the "## FAQ" heading with no content
    if (qaMatch[1].match(/^\s*(FAQ|Frequently Asked Questions)\s*$/i)) continue;

    const question = qaMatch[1].trim().replace(/^Q:\s*/i, "");
    const answer = qaMatch[2].trim();

    if (question && answer) {
      items.push({ question, answer });
    }
  }

  return items.length > 0 ? items : null;
}
// Parse HowTo sections from markdown content
export function parseHowToSection(content: string) {
  // Look for sections that start with ## How to
  const howToRegex = /## (?:How to|Cara) (.*?)(?=##|$)/i;
  const howToMatch = content.match(howToRegex);

  if (!howToMatch) return null;

  const howToTitle = howToMatch[1].trim();
  const howToContent = howToMatch[0].trim();

  // Extract description (first paragraph after title)
  const descriptionMatch = howToContent.match(
    /## How to .*?\n\n(.*?)(?=\n\n|$)/
  );
  const description = descriptionMatch ? descriptionMatch[1].trim() : "";

  // Extract steps - assuming they start with "### Langkah X:" or "### X."
  const steps = [];
  const stepRegex = /### (?:Langkah )?(\d+)[:.](.*?)(?=### (?:Step )?|$)/gs;
  let stepMatch;

  while ((stepMatch = stepRegex.exec(howToContent)) !== null) {
    const stepName = stepMatch[2].trim().split("\n")[0];
    const stepText = stepMatch[2].trim().split("\n").slice(1).join("\n").trim();

    // Extract image if there's any in markdown format
    const imageMatch = stepText.match(/!\[.*?\]\((.*?)\)/);
    const image = imageMatch ? imageMatch[1] : null;

    steps.push({
      name: stepName,
      text: stepText,
      image,
    });
  }

  // Look for supplies/tools sections
  const suppliesMatch = howToContent.match(
    /### (?:Supplies|Materials) Needed:?\n([\s\S]*?)(?=###|$)/i
  );
  const supplies = suppliesMatch
    ? suppliesMatch[1]
        .trim()
        .split("\n")
        .filter(
          (line) => line.trim().startsWith("*") || line.trim().startsWith("-")
        )
        .map((line) => line.replace(/^\s*[*-]\s*/, "").trim())
    : [];

  const toolsMatch = howToContent.match(
    /### Tools Needed:?\n([\s\S]*?)(?=###|$)/i
  );
  const tools = toolsMatch
    ? toolsMatch[1]
        .trim()
        .split("\n")
        .filter(
          (line) => line.trim().startsWith("*") || line.trim().startsWith("-")
        )
        .map((line) => line.replace(/^\s*[*-]\s*/, "").trim())
    : [];

  // Look for time estimation
  const timeMatch = howToContent.match(/Time: (.*?)(?=\n|$)/i);
  const time = timeMatch ? convertToISO8601Duration(timeMatch[1].trim()) : null;

  // This is what we'll return if we found steps
  if (steps.length > 0) {
    return {
      title: `How to ${howToTitle}`,
      description,
      steps,
      supplies,
      tools,
      totalTime: time,
    };
  }

  return null;
}

// New function to find related posts based on tags and content keywords
export function findRelatedPosts(currentPostId, currentPostTags, allPosts) {
  // Convert tags to array if it's a string
  const tags =
    typeof currentPostTags === "string"
      ? currentPostTags.split(",").map((tag) => tag.trim().toLowerCase())
      : [];

  // Filter out the current post and find posts with similar tags
  return allPosts
    .filter((post) => post.id !== currentPostId)
    .map((post) => {
      let score = 0;

      // Check for shared tags - this is the strongest signal for relatedness
      const postTags =
        typeof post.tags === "string"
          ? post.tags.split(",").map((tag) => tag.trim().toLowerCase())
          : [];

      // Calculate tag overlap
      const sharedTags = tags.filter((tag) => postTags.includes(tag));
      score += sharedTags.length * 2; // Weight tag matches more heavily

      // Simple keyword matching from title/description
      const postKeywords = (post.title + " " + (post.desc || "")).toLowerCase();

      // Check for certain important keywords (customize for your content)
      const keywordsToCheck = ["lilin", "candle", "aromaterapi", "wax", "soy"];
      keywordsToCheck.forEach((keyword) => {
        if (
          postKeywords.includes(keyword) &&
          tags.some((tag) => tag.includes(keyword))
        ) {
          score += 1;
        }
      });

      return {
        ...post,
        relatednessScore: score,
      };
    })
    .filter((post) => post.relatednessScore > 0)
    .sort((a, b) => b.relatednessScore - a.relatednessScore)
    .slice(0, 3); // Get top 3 related posts
}

// Helper function to convert human-readable time to ISO 8601 duration format
export function convertToISO8601Duration(timeString: string) {
  // Simple conversion for common formats like "30 minutes", "2 hours", etc.
  const minutesMatch = timeString.match(/(\d+)\s*(?:min|minute|minutes)/i);
  if (minutesMatch) {
    return `PT${minutesMatch[1]}M`;
  }

  const hoursMatch = timeString.match(/(\d+)\s*(?:hr|hour|hours)/i);
  if (hoursMatch) {
    return `PT${hoursMatch[1]}H`;
  }

  const hoursAndMinutesMatch = timeString.match(
    /(\d+)\s*(?:hr|hour|hours).*?(\d+)\s*(?:min|minute|minutes)/i
  );
  if (hoursAndMinutesMatch) {
    return `PT${hoursAndMinutesMatch[1]}H${hoursAndMinutesMatch[2]}M`;
  }

  // Default to 30 minutes if we can't parse
  return "PT30M";
}

export function extractHeadings(markdown) {
  const headingRegex = /^(#{2,4})\s+(.+)$/gm;
  const headings = [];
  let match;

  while ((match = headingRegex.exec(markdown)) !== null) {
    const level = match[1].length;
    const text = match[2].trim();
    const slug = generateSlug(text);

    headings.push({
      level,
      text,
      slug,
    });
  }

  return headings;
}

// Generate consistent slugs for headings
export function generateSlug(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "") // Remove special characters
    .replace(/\s+/g, "-") // Replace spaces with hyphens
    .replace(/--+/g, "-") // Replace multiple hyphens with single hyphen
    .trim();
}

// Add IDs to HTML headings for anchor links
export function addIdsToHeadings(html, headings) {
  let modifiedHtml = html;

  headings.forEach((heading) => {
    const headingTag = `h${heading.level}`;
    const headingRegex = new RegExp(
      `<${headingTag}>(${escapeRegExp(heading.text)})</${headingTag}>`,
      "g"
    );
    modifiedHtml = modifiedHtml.replace(
      headingRegex,
      `<${headingTag} id="${heading.slug}">${heading.text}</${headingTag}>`
    );
  });

  return modifiedHtml;
}

// Helper function to escape special characters for RegExp
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
