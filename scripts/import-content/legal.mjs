// The tours site's legal and help pages (Content keys privacy, terms, booking-terms, cookies, faq), written for the
// new site from how it actually works. English only: German and French are added once the English is final.
// booking-terms is created but NOT published: its cancellation charges are Dave's to decide (marked "To confirm").
const BUSINESS = "Lalibela Wonders Tours";

export const LEGAL = [
  {
    key: "privacy", kind: "legal", slug: "privacy", publish: true,
    title: "Privacy policy",
    body: `${BUSINESS}, Lalibela, Amhara, Ethiopia, is responsible for the personal data you share with us through this website, by email, by phone or on WhatsApp. Contact us about your data at the email address on our [contact page](/en/contact).

## What we collect

- **When you send an enquiry or plan a trip:** your name, email address and, if you give them, your phone or WhatsApp number, country, travel dates, the number of adults and children, your interests, budget and the message you write. We also record when you agreed to be contacted.
- **When you book:** the names, nationalities, dates of birth and dietary needs of the travellers, which hotels, parks and domestic airlines need, and the payments you make (amount, date, bank reference).
- **When you browse:** your language choice in a cookie, and your currency choice in your browser. We don't use advertising or tracking cookies (see our [cookie policy](/en/cookies)).

## Why we use it

To answer your enquiry, prepare and send quotes, arrange and run your trip, take payments and keep the records the law requires. We email you only about your trip: confirmations, reminders before payments are due and before you travel, and one request for a review afterwards. We never sell your data or use it for advertising.

The legal basis is your request and our contract with you (to plan and run the trip), your consent (to contact you about an enquiry), and our legal obligations (accounting records).

## Who else sees it

Only what each needs: the hotels, guides, drivers, parks and airlines that make up your trip; our email provider; and the companies that host this website and its files, under contracts that protect your data. Some of them are outside your country; where the law requires it, we use the safeguards it provides.

## How long we keep it

Enquiries that don't become bookings: two years from our last exchange. Bookings and payments: as long as accounting and tax law require. Then we delete or anonymise them.

## Your rights

You can ask us to see, correct, delete or hand over your data, to stop using it, or object to its use, and you can withdraw consent at any time. Write to us and we answer within 30 days. If you live in the European Union or the United Kingdom, you can also complain to your data protection authority.

## Changes

We update this policy when how we work changes; the date of the last change is below.

*Last updated: 1 December 2026.*`,
  },
  {
    key: "cookies", kind: "legal", slug: "cookies", publish: true,
    title: "Cookie policy",
    body: `This website uses as little as it needs, and nothing to follow you around the web.

## What we store on your device

| Name | Where | What for | How long |
|---|---|---|---|
| \`lw_lang\` | Cookie | Remembers the language you chose, on all our sites | 1 year |
| \`lw-currency\` | Your browser's storage | Remembers the currency you chose for prices | Until you clear it |

Both are needed for the site to work as you set it, so they don't need your consent. Neither is shared with anyone.

## Statistics and advertising

We don't use statistics, advertising or social media cookies today. If we add any, we will ask for your consent first, and the site will work the same if you say no.

## Managing cookies

You can delete or block cookies in your browser's settings. The site still works; it just forgets your language and currency.

*Last updated: 1 December 2026.*`,
  },
  {
    key: "terms", kind: "legal", slug: "terms", publish: true,
    title: "Website terms",
    body: `These terms cover your use of this website. Bookings are covered by our booking and cancellation terms, sent with every quote.

## Information on the site

We describe our tours, places and festivals as accurately as we can. Itineraries, prices and festival dates can change: church calendars, weather, roads and permits all play a part. A quote we send you is what counts for your trip.

Prices are set in US dollars. Prices shown in other currencies are a guide at the day's rate; you are charged in US dollars.

## Photos and texts

The photos and texts on this site belong to ${BUSINESS} or the people who made them. Please ask before using them.

## Links

We link to other sites, such as maps and messaging apps, for your convenience. We aren't responsible for their content.

## Contact

Questions about these terms: see our [contact page](/en/contact).

*Last updated: 1 December 2026.*`,
  },
  {
    key: "booking-terms", kind: "legal", slug: "booking-terms", publish: false,
    title: "Booking and cancellation terms",
    body: `These terms apply when you book a trip with ${BUSINESS}.

## How booking works

1. **Enquiry:** you tell us what you'd like; there's no cost and no commitment.
2. **Quote:** we send a written quote with the itinerary, what's included, the price per person in US dollars and how long it's valid.
3. **Deposit:** your booking is made when we receive the deposit stated in the quote (usually 30%). We confirm by email.
4. **Balance:** the rest is due 30 days before your trip starts. For trips booked less than 30 days ahead, the full price is due when you book.

We take payment by bank transfer in US dollars. Bank charges on your side are yours to pay; please quote your booking reference.

## Changes

Ask us and we'll do our best. Changes can change the price if hotels, flights or permits have to be rebooked.

## If you cancel

Tell us in writing (email or WhatsApp). **To confirm with Dave:** the charges below are a proposal.

- More than 60 days before the start: we refund what you paid, less the deposit.
- 60 to 30 days: 50% of the trip price.
- Less than 30 days: 100% of the trip price.

## If we have to change or cancel

If something outside our control (unrest, natural events, road or airport closures, decisions by authorities or churches) affects your trip, we'll offer the closest alternative. If we cancel, you get back everything you paid us.

## Travel insurance

Please take out travel insurance that covers cancellation, medical care and evacuation.

## Your responsibilities

A valid passport and visa, the vaccinations your doctor advises, and respect for local customs, especially in churches and at festivals.

*Last updated: 1 December 2026.*`,
  },
  {
    key: "faq", kind: "faq", slug: "faq", publish: true,
    title: "Questions travellers ask",
    summary: "Visas, the best time to come, payments, altitude and what to pack: the questions we hear most.",
    faqs: [
      ["Do I need a visa for Ethiopia?", "Most visitors need one. Many nationalities can apply online for an e-visa on the Ethiopian immigration website before travelling; check the current rules for your passport before you book flights."],
      ["When is the best time to visit Lalibela?", "October to March is dry and green after the rains, and includes Genna (7 January) and Timket (19 January), when the town fills with pilgrims. June to September is the rainy season: quieter, cooler and very green, with some roads slower."],
      ["How do I pay, and in which currency?", "Prices are in US dollars. You book with a deposit (usually 30%) by bank transfer and pay the balance 30 days before the trip. The quote email has the bank details and your booking reference."],
      ["Are the tours private?", "Yes. Most of our tours are private, with your own guide and driver, and can start on any date. We can adapt the pace, the hotels and the places you visit."],
      ["Is Lalibela high? Will I feel the altitude?", "Lalibela is at about 2,500 metres. Most people feel fine after a day; take it easy at first and drink plenty of water. The Simien Mountains go higher, and we plan treks with that in mind."],
      ["What should I wear in the churches?", "Modest clothing that covers shoulders and knees, and a scarf for women is appreciated. You take your shoes off inside, so socks help. Ask before photographing people at prayer."],
      ["Can I pay with a card in Ethiopia?", "Cards work in the larger hotels, but cash is still common. Bring some US dollars or euros to change into birr, and use cash machines in the cities."],
      ["How do I reach you quickly?", "WhatsApp is fastest: we usually answer the same day. You can also use the enquiry form or email."],
    ],
  },
];
