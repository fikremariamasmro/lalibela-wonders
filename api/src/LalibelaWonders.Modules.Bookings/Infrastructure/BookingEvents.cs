using LalibelaWonders.Shared.Notifications;

namespace LalibelaWonders.Modules.Bookings.Infrastructure;

/// <summary>Bookings' notifications (docs/modules/bookings/workflows.md#notifications-raised). Travellers get theirs in
/// their language (English, German, French); staff in English.</summary>
internal sealed class BookingEvents : INotificationCatalog
{
    private static Dictionary<string, bool> Email => new() { [NotificationChannels.Email] = true };
    private static Dictionary<string, bool> Staff(bool push = false) => new() { [NotificationChannels.InApp] = true, [NotificationChannels.Email] = true, [NotificationChannels.Push] = push };

    public IEnumerable<NotificationEventDefinition> Events =>
    [
        new(BookingsNotifications.EnquiryReceived, "We have the traveller's enquiry", Email, ["name", "reference", "tour", "whatsapp"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("We have your enquiry ({{reference}})", "We have your enquiry",
                "Hello {{name}},\n\nThank you for writing to Lalibela Wonders Tours about {{tour}}. Dave or someone from the team will reply within a day with a plan and a clear price.\n\nYour reference is {{reference}}. For anything urgent, message us on WhatsApp: {{whatsapp}}.\n\nSee you soon in Ethiopia!"),
            ["de"] = new("Wir haben Ihre Anfrage erhalten ({{reference}})", "Wir haben Ihre Anfrage",
                "Hallo {{name}},\n\nvielen Dank für Ihre Anfrage zu {{tour}} bei Lalibela Wonders Tours. Dave oder jemand aus dem Team antwortet Ihnen innerhalb eines Tages mit einem Plan und einem klaren Preis.\n\nIhre Referenz ist {{reference}}. Bei Eiligem schreiben Sie uns auf WhatsApp: {{whatsapp}}.\n\nBis bald in Äthiopien!"),
            ["fr"] = new("Nous avons bien reçu votre demande ({{reference}})", "Nous avons votre demande",
                "Bonjour {{name}},\n\nmerci d'avoir écrit à Lalibela Wonders Tours au sujet de {{tour}}. Dave ou quelqu'un de l'équipe vous répond sous 24 heures avec un programme et un prix clair.\n\nVotre référence est {{reference}}. Pour toute urgence, écrivez-nous sur WhatsApp : {{whatsapp}}.\n\nÀ bientôt en Éthiopie !"),
        }, Mandatory: true),
        new(BookingsNotifications.EnquiryNew, "A new enquiry came in", Staff(push: true), ["reference", "name", "tour", "dates", "party", "link"],
            new Dictionary<string, NotificationTexts> { ["en"] = new("New enquiry {{reference}}: {{tour}}", "New enquiry: {{tour}}",
                "{{name}} asks about {{tour}} for {{party}}, {{dates}}.\n\nReply within a day: open the enquiry to send a quote.", "Open the enquiry") }, LinkField: "link"),
        new(BookingsNotifications.QuoteSent, "The quote, with payment instructions", Email, ["name", "reference", "tour", "dates", "party", "lines", "total", "deposit", "balance", "balanceDue", "validUntil", "note", "instructions", "whatsapp"],
            new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("Your quote for {{tour}} ({{reference}})", "Your quote is ready",
                "Hello {{name}},\n\nHere is our quote for {{tour}}, {{dates}}, for {{party}}.\n\n{{lines}}\nTotal: {{total}}\n\n{{note}}To book, please pay the deposit of {{deposit}}. The balance of {{balance}} is due by {{balanceDue}}. This quote is valid until {{validUntil}}.\n\nHow to pay:\n{{instructions}}\n\nWe confirm your trip as soon as the deposit arrives. Questions? Reply to this email or message us on WhatsApp: {{whatsapp}}."),
            ["de"] = new("Ihr Angebot für {{tour}} ({{reference}})", "Ihr Angebot ist da",
                "Hallo {{name}},\n\nhier ist unser Angebot für {{tour}}, {{dates}}, für {{party}}.\n\n{{lines}}\nGesamt: {{total}}\n\n{{note}}Zum Buchen zahlen Sie bitte die Anzahlung von {{deposit}}. Der Restbetrag von {{balance}} ist bis {{balanceDue}} fällig. Dieses Angebot gilt bis {{validUntil}}.\n\nSo zahlen Sie:\n{{instructions}}\n\nSobald die Anzahlung eingeht, bestätigen wir Ihre Reise. Fragen? Antworten Sie auf diese E-Mail oder schreiben Sie uns auf WhatsApp: {{whatsapp}}."),
            ["fr"] = new("Votre devis pour {{tour}} ({{reference}})", "Votre devis est prêt",
                "Bonjour {{name}},\n\nvoici notre devis pour {{tour}}, {{dates}}, pour {{party}}.\n\n{{lines}}\nTotal : {{total}}\n\n{{note}}Pour réserver, merci de régler l'acompte de {{deposit}}. Le solde de {{balance}} est à régler avant le {{balanceDue}}. Ce devis est valable jusqu'au {{validUntil}}.\n\nComment payer :\n{{instructions}}\n\nNous confirmons votre voyage dès réception de l'acompte. Des questions ? Répondez à cet e-mail ou écrivez-nous sur WhatsApp : {{whatsapp}}."),
        }, Mandatory: true),
        new(BookingsNotifications.PaymentReceived, "A receipt for a payment received", Email, ["name", "reference", "amount", "paid", "due"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("We received your payment ({{reference}})", "Payment received", "Hello {{name}},\n\nWe received {{amount}} for {{reference}}. Thank you!\n\nPaid so far: {{paid}}. Still to pay: {{due}}."),
            ["de"] = new("Wir haben Ihre Zahlung erhalten ({{reference}})", "Zahlung erhalten", "Hallo {{name}},\n\nwir haben {{amount}} für {{reference}} erhalten. Vielen Dank!\n\nBisher bezahlt: {{paid}}. Noch offen: {{due}}."),
            ["fr"] = new("Nous avons reçu votre paiement ({{reference}})", "Paiement reçu", "Bonjour {{name}},\n\nnous avons reçu {{amount}} pour {{reference}}. Merci !\n\nDéjà payé : {{paid}}. Reste à payer : {{due}}."),
        }, Mandatory: true),
        new(BookingsNotifications.DepositReceived, "A deposit arrived: the booking can be confirmed", Staff(), ["reference", "name", "tour", "link"],
            new Dictionary<string, NotificationTexts> { ["en"] = new("Deposit received: {{reference}}", "Deposit received: {{reference}}",
                "The deposit for {{tour}} ({{name}}) is paid.\n\nCheck guide, rooms and transport, then confirm the booking.", "Open the booking") }, LinkField: "link"),
        new(BookingsNotifications.BookingConfirmed, "The trip is confirmed", Email, ["name", "reference", "tour", "dates", "party", "balance", "balanceDue", "whatsapp"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("Your trip is confirmed ({{reference}})", "Your trip is confirmed",
                "Hello {{name}},\n\nYour trip is confirmed: {{tour}}, {{dates}}, for {{party}}. Your guide, rooms and transport are being arranged.\n\nStill to pay: {{balance}}, by {{balanceDue}}. We'll send you everything you need before you travel.\n\nFor anything at all, message us on WhatsApp: {{whatsapp}}."),
            ["de"] = new("Ihre Reise ist bestätigt ({{reference}})", "Ihre Reise ist bestätigt",
                "Hallo {{name}},\n\nIhre Reise ist bestätigt: {{tour}}, {{dates}}, für {{party}}. Guide, Unterkünfte und Transport werden organisiert.\n\nNoch offen: {{balance}}, bis {{balanceDue}}. Vor der Reise senden wir Ihnen alles, was Sie brauchen.\n\nFür alles Weitere schreiben Sie uns auf WhatsApp: {{whatsapp}}."),
            ["fr"] = new("Votre voyage est confirmé ({{reference}})", "Votre voyage est confirmé",
                "Bonjour {{name}},\n\nvotre voyage est confirmé : {{tour}}, {{dates}}, pour {{party}}. Votre guide, les hébergements et le transport sont en cours d'organisation.\n\nReste à payer : {{balance}}, avant le {{balanceDue}}. Nous vous enverrons tout le nécessaire avant le départ.\n\nPour toute question, écrivez-nous sur WhatsApp : {{whatsapp}}."),
        }, Mandatory: true),
        new(BookingsNotifications.BalanceReminder, "The balance is due soon", Email, ["name", "reference", "tour", "balance", "balanceDue", "instructions"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("Balance due for your trip ({{reference}})", "Balance due soon", "Hello {{name}},\n\nA friendly reminder: the balance of {{balance}} for {{tour}} is due by {{balanceDue}}.\n\nHow to pay:\n{{instructions}}\n\nIf you've just paid, thank you, and please ignore this email."),
            ["de"] = new("Restzahlung für Ihre Reise ({{reference}})", "Restzahlung bald fällig", "Hallo {{name}},\n\neine freundliche Erinnerung: Der Restbetrag von {{balance}} für {{tour}} ist bis {{balanceDue}} fällig.\n\nSo zahlen Sie:\n{{instructions}}\n\nWenn Sie gerade bezahlt haben, vielen Dank, dann ignorieren Sie diese E-Mail bitte."),
            ["fr"] = new("Solde à régler pour votre voyage ({{reference}})", "Solde bientôt dû", "Bonjour {{name}},\n\nun petit rappel : le solde de {{balance}} pour {{tour}} est à régler avant le {{balanceDue}}.\n\nComment payer :\n{{instructions}}\n\nSi vous venez de payer, merci, et ignorez cet e-mail."),
        }),
        new(BookingsNotifications.TripTomorrow, "A trip starts tomorrow", new Dictionary<string, bool> { [NotificationChannels.InApp] = true, [NotificationChannels.Push] = true }, ["reference", "name", "tour", "party", "link"],
            new Dictionary<string, NotificationTexts> { ["en"] = new("Trip tomorrow: {{reference}}", "Trip tomorrow: {{tour}}", "{{name}} starts {{tour}} tomorrow, {{party}}.", "Open the booking") }, LinkField: "link"),
        new(BookingsNotifications.ReviewRequest, "Asking the traveller for a review, with their personal review link", Email, ["name", "tour", "review", "whatsapp"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("How was your trip?", "How was your trip?", "Hello {{name}},\n\nWe hope you enjoyed {{tour}} as much as we enjoyed showing you around. Would you tell others about it? It takes two minutes, and it helps travellers like you find us: {{review}}\n\nIf you also have a moment for Tripadvisor or Google, that helps too.\n\nThank you, and we'd love to welcome you back. WhatsApp: {{whatsapp}}", "Write a review"),
            ["de"] = new("Wie war Ihre Reise?", "Wie war Ihre Reise?", "Hallo {{name}},\n\nwir hoffen, {{tour}} hat Ihnen so gut gefallen wie uns die Zeit mit Ihnen. Würden Sie anderen davon erzählen? Es dauert zwei Minuten und hilft Reisenden wie Ihnen, uns zu finden: {{review}}\n\nWenn Sie auch auf Tripadvisor oder Google ein paar Worte schreiben, hilft das ebenfalls.\n\nVielen Dank, wir freuen uns auf ein Wiedersehen. WhatsApp: {{whatsapp}}", "Bewertung schreiben"),
            ["fr"] = new("Comment s'est passé votre voyage ?", "Comment s'est passé votre voyage ?", "Bonjour {{name}},\n\nnous espérons que {{tour}} vous a plu autant qu'à nous de vous faire découvrir l'Éthiopie. Voudriez-vous en parler ? Cela prend deux minutes et aide d'autres voyageurs à nous trouver : {{review}}\n\nSi vous avez aussi un moment pour Tripadvisor ou Google, cela nous aide également.\n\nMerci, et au plaisir de vous revoir. WhatsApp : {{whatsapp}}", "Écrire un avis"),
        }, Sensitive: true, LinkField: "review"),
        new(BookingsNotifications.ReviewReceived, "A traveller wrote a review", Staff(push: true), ["name", "rating", "tour", "link"],
            new Dictionary<string, NotificationTexts> { ["en"] = new("New review from {{name}} ({{rating}}/5)", "New review: {{rating}}/5",
                "{{name}} reviewed {{tour}}: {{rating}} out of 5.\n\nRead it and publish or hide it.", "Open reviews") }, LinkField: "link"),
    ];
}
