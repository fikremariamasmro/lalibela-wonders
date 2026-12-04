using LalibelaWonders.Shared.Notifications;

namespace LalibelaWonders.Modules.Shop.Infrastructure;

/// <summary>Shop's notifications (docs/modules/shop/workflows.md#notifications-raised). Customers get theirs in their
/// language; staff in English. Emails with the tracking link are sensitive: the link opens the order.</summary>
internal sealed class ShopEvents : INotificationCatalog
{
    private static Dictionary<string, bool> Email => new() { [NotificationChannels.Email] = true };
    private static Dictionary<string, bool> Staff(bool push = false) => new() { [NotificationChannels.InApp] = true, [NotificationChannels.Email] = true, [NotificationChannels.Push] = push };

    public IEnumerable<NotificationEventDefinition> Events =>
    [
        new(ShopNotifications.OrderPlaced, "The order confirmation; shipping is an estimate until staff confirm it", Email,
            ["name", "reference", "lines", "subtotal", "shipping", "total", "method", "track", "whatsapp"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("We have your order {{reference}}", "Thank you for your order",
                "Hello {{name}},\n\nthank you for your order {{reference}} from Lalibela Wonders. Every piece is new, handmade work from Ethiopia, and we're keeping yours for you.\n\n{{lines}}\nSubtotal: {{subtotal}}\nEstimated shipping ({{method}}): {{shipping}}\nEstimated total: {{total}}\n\nPostal rates from Ethiopia change from day to day, so we now weigh your parcel and check today's rate. Usually within one working day we email you the final total and how to pay. Please don't pay before then.\n\nFollow your order here: {{track}}\n\nQuestions? Reply to this email or message us on WhatsApp: {{whatsapp}}.", "Follow your order"),
            ["de"] = new("Wir haben Ihre Bestellung {{reference}}", "Vielen Dank für Ihre Bestellung",
                "Hallo {{name}},\n\nvielen Dank für Ihre Bestellung {{reference}} bei Lalibela Wonders. Jedes Stück ist neue Handarbeit aus Äthiopien, und wir reservieren Ihre Stücke für Sie.\n\n{{lines}}\nZwischensumme: {{subtotal}}\nVoraussichtlicher Versand ({{method}}): {{shipping}}\nVoraussichtlich gesamt: {{total}}\n\nDie Posttarife ab Äthiopien ändern sich täglich. Wir wiegen daher Ihr Paket und prüfen den heutigen Tarif. Meist innerhalb eines Werktags schicken wir Ihnen den endgültigen Betrag und die Zahlungsangaben. Bitte zahlen Sie erst dann.\n\nIhre Bestellung verfolgen: {{track}}\n\nFragen? Antworten Sie auf diese E-Mail oder schreiben Sie uns auf WhatsApp: {{whatsapp}}.", "Bestellung verfolgen"),
            ["fr"] = new("Nous avons bien reçu votre commande {{reference}}", "Merci pour votre commande",
                "Bonjour {{name}},\n\nmerci pour votre commande {{reference}} chez Lalibela Wonders. Chaque pièce est un travail artisanal neuf d'Éthiopie, et nous vous les réservons.\n\n{{lines}}\nSous-total : {{subtotal}}\nLivraison estimée ({{method}}) : {{shipping}}\nTotal estimé : {{total}}\n\nLes tarifs postaux depuis l'Éthiopie changent d'un jour à l'autre : nous pesons donc votre colis et vérifions le tarif du jour. En général sous un jour ouvré, nous vous envoyons le total définitif et les modalités de paiement. Merci de ne pas payer avant.\n\nSuivre votre commande : {{track}}\n\nDes questions ? Répondez à cet e-mail ou écrivez-nous sur WhatsApp : {{whatsapp}}.", "Suivre la commande"),
        }, Mandatory: true, Sensitive: true, LinkField: "track"),
        new(ShopNotifications.ShippingConfirmed, "The final total with today's shipping cost, and how to pay", Email,
            ["name", "reference", "lines", "subtotal", "shipping", "total", "due", "method", "note", "instructions", "reservedUntil", "track", "whatsapp"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("Your order {{reference}}: final total and how to pay", "Your final total: {{due}} to pay",
                "Hello {{name}},\n\nwe have weighed your parcel and checked today's postal rate for order {{reference}}.\n\n{{lines}}\nSubtotal: {{subtotal}}\nShipping ({{method}}): {{shipping}}\nTotal: {{total}}\n\n{{note}}\n\nTo complete your order, please pay {{due}} by bank transfer. We keep your pieces for you until {{reservedUntil}}.\n\n{{instructions}}\n\nWe send them as soon as the payment arrives. Your order: {{track}}\n\nQuestions? WhatsApp: {{whatsapp}}.", "Follow your order"),
            ["de"] = new("Ihre Bestellung {{reference}}: Endbetrag und Zahlung", "Ihr Endbetrag: {{due}}",
                "Hallo {{name}},\n\nwir haben Ihr Paket gewogen und den heutigen Posttarif für die Bestellung {{reference}} geprüft.\n\n{{lines}}\nZwischensumme: {{subtotal}}\nVersand ({{method}}): {{shipping}}\nGesamt: {{total}}\n\n{{note}}\n\nBitte überweisen Sie {{due}}, um die Bestellung abzuschließen. Wir reservieren Ihre Stücke bis {{reservedUntil}}.\n\n{{instructions}}\n\nSobald die Zahlung eingeht, schicken wir sie los. Ihre Bestellung: {{track}}\n\nFragen? WhatsApp: {{whatsapp}}.", "Bestellung verfolgen"),
            ["fr"] = new("Votre commande {{reference}} : total définitif et paiement", "Votre total définitif : {{due}}",
                "Bonjour {{name}},\n\nnous avons pesé votre colis et vérifié le tarif postal du jour pour la commande {{reference}}.\n\n{{lines}}\nSous-total : {{subtotal}}\nLivraison ({{method}}) : {{shipping}}\nTotal : {{total}}\n\n{{note}}\n\nPour finaliser votre commande, merci de régler {{due}} par virement. Nous gardons vos pièces jusqu'au {{reservedUntil}}.\n\n{{instructions}}\n\nNous les expédions dès réception du paiement. Votre commande : {{track}}\n\nDes questions ? WhatsApp : {{whatsapp}}.", "Suivre la commande"),
        }, Mandatory: true, Sensitive: true, LinkField: "track"),
        new(ShopNotifications.PaymentReminder, "A day before an unpaid order's reservation ends", Email,
            ["name", "reference", "total", "instructions", "reservedUntil", "track", "whatsapp"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("Your order {{reference}} is waiting for payment", "We're keeping your pieces until tomorrow",
                "Hello {{name}},\n\nwe're still keeping the pieces of order {{reference}} for you until {{reservedUntil}}. To complete it, please pay {{total}}:\n\n{{instructions}}\n\nAlready paid? Then thank you: it can take a day or two to reach us. Your order: {{track}}", "Follow your order"),
            ["de"] = new("Ihre Bestellung {{reference}} wartet auf die Zahlung", "Wir reservieren Ihre Stücke bis morgen",
                "Hallo {{name}},\n\nwir reservieren die Stücke Ihrer Bestellung {{reference}} noch bis {{reservedUntil}}. Bitte überweisen Sie {{total}}:\n\n{{instructions}}\n\nSchon bezahlt? Dann vielen Dank: Es kann ein, zwei Tage dauern, bis es bei uns ankommt. Ihre Bestellung: {{track}}", "Bestellung verfolgen"),
            ["fr"] = new("Votre commande {{reference}} attend son paiement", "Nous gardons vos pièces jusqu'à demain",
                "Bonjour {{name}},\n\nnous gardons encore les pièces de la commande {{reference}} jusqu'au {{reservedUntil}}. Pour la finaliser, merci de régler {{total}} :\n\n{{instructions}}\n\nDéjà payé ? Merci : le virement peut mettre un ou deux jours à nous parvenir. Votre commande : {{track}}", "Suivre la commande"),
        }, Sensitive: true, LinkField: "track"),
        new(ShopNotifications.OrderPaid, "The order is paid: receipt", Email, ["name", "reference", "total", "track"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("Payment received for {{reference}}", "Thank you: we have your payment",
                "Hello {{name}},\n\nwe have received {{total}} for order {{reference}}. We now prepare the export papers and pack your pieces with care; you'll get the tracking number when it leaves. Your order: {{track}}", "Follow your order"),
            ["de"] = new("Zahlung für {{reference}} erhalten", "Vielen Dank: Ihre Zahlung ist da",
                "Hallo {{name}},\n\nwir haben {{total}} für die Bestellung {{reference}} erhalten. Jetzt bereiten wir die Ausfuhrpapiere vor und verpacken Ihre Stücke sorgfältig; die Sendungsnummer erhalten Sie beim Versand. Ihre Bestellung: {{track}}", "Bestellung verfolgen"),
            ["fr"] = new("Paiement reçu pour {{reference}}", "Merci : nous avons reçu votre paiement",
                "Bonjour {{name}},\n\nnous avons bien reçu {{total}} pour la commande {{reference}}. Nous préparons les papiers d'exportation et emballons vos pièces avec soin ; vous recevrez le numéro de suivi à l'expédition. Votre commande : {{track}}", "Suivre la commande"),
        }, Mandatory: true, Sensitive: true, LinkField: "track"),
        new(ShopNotifications.OrderShipped, "The order is on its way, with the tracking number", Email, ["name", "reference", "carrier", "tracking", "track"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("Your order {{reference}} is on its way", "Your pieces are on their way",
                "Hello {{name}},\n\nyour order {{reference}} has left Lalibela with {{carrier}}. Tracking number: {{tracking}}.\n\nYour order: {{track}}\n\nWe hope you'll love them.", "Follow your order"),
            ["de"] = new("Ihre Bestellung {{reference}} ist unterwegs", "Ihre Stücke sind unterwegs",
                "Hallo {{name}},\n\nIhre Bestellung {{reference}} hat Lalibela mit {{carrier}} verlassen. Sendungsnummer: {{tracking}}.\n\nIhre Bestellung: {{track}}\n\nWir hoffen, sie gefallen Ihnen.", "Bestellung verfolgen"),
            ["fr"] = new("Votre commande {{reference}} est en route", "Vos pièces sont en route",
                "Bonjour {{name}},\n\nvotre commande {{reference}} a quitté Lalibela avec {{carrier}}. Numéro de suivi : {{tracking}}.\n\nVotre commande : {{track}}\n\nNous espérons qu'elles vous plairont.", "Suivre la commande"),
        }, Mandatory: true, Sensitive: true, LinkField: "track"),
        new(ShopNotifications.OrderDelivered, "The order has arrived: thanks, and how to reach us", Email, ["name", "reference", "track", "whatsapp"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("Your order {{reference}} has arrived", "Your pieces have arrived",
                "Hello {{name}},\n\nyour order {{reference}} has been delivered. Thank you for supporting the makers of Lalibela.\n\nIf anything isn't right, write to us on WhatsApp ({{whatsapp}}) and we'll put it right. We'd love to see a photo of your piece at home, too.\n\nYour order: {{track}}", "See your order"),
            ["de"] = new("Ihre Bestellung {{reference}} ist angekommen", "Ihre Stücke sind angekommen",
                "Hallo {{name}},\n\nIhre Bestellung {{reference}} wurde zugestellt. Danke, dass Sie die Kunsthandwerker Lalibelas unterstützen.\n\nWenn etwas nicht stimmt, schreiben Sie uns per WhatsApp ({{whatsapp}}), wir kümmern uns darum. Über ein Foto Ihres Stücks bei Ihnen zu Hause freuen wir uns sehr.\n\nIhre Bestellung: {{track}}", "Bestellung ansehen"),
            ["fr"] = new("Votre commande {{reference}} est arrivée", "Vos pièces sont arrivées",
                "Bonjour {{name}},\n\nvotre commande {{reference}} a été livrée. Merci de soutenir les artisans de Lalibela.\n\nSi quelque chose ne va pas, écrivez-nous sur WhatsApp ({{whatsapp}}) et nous arrangerons cela. Nous serions ravis de voir une photo de votre pièce chez vous.\n\nVotre commande : {{track}}", "Voir la commande"),
        }, Mandatory: true, Sensitive: true, LinkField: "track"),
        new(ShopNotifications.OrderCancelled, "The order is cancelled", Email, ["name", "reference", "reason", "shop", "whatsapp"], new Dictionary<string, NotificationTexts>
        {
            ["en"] = new("Your order {{reference}} is cancelled", "Your order is cancelled",
                "Hello {{name}},\n\nyour order {{reference}} is cancelled: {{reason}}\n\nIf you paid anything, we'll refund it. You're welcome to order again: {{shop}}\n\nQuestions? WhatsApp: {{whatsapp}}."),
            ["de"] = new("Ihre Bestellung {{reference}} ist storniert", "Ihre Bestellung ist storniert",
                "Hallo {{name}},\n\nIhre Bestellung {{reference}} ist storniert: {{reason}}\n\nFalls Sie schon bezahlt haben, erstatten wir den Betrag. Sie können gern neu bestellen: {{shop}}\n\nFragen? WhatsApp: {{whatsapp}}."),
            ["fr"] = new("Votre commande {{reference}} est annulée", "Votre commande est annulée",
                "Bonjour {{name}},\n\nvotre commande {{reference}} est annulée : {{reason}}\n\nSi vous avez déjà payé, nous vous rembourserons. Vous pouvez commander à nouveau : {{shop}}\n\nDes questions ? WhatsApp : {{whatsapp}}."),
        }, Mandatory: true),
        new(ShopNotifications.OrderNew, "A new shop order", Staff(push: true), ["reference", "name", "total", "country", "link"],
            new Dictionary<string, NotificationTexts> { ["en"] = new("New order {{reference}}: confirm the shipping", "New order: confirm the shipping",
                "{{name}} ({{country}}) ordered for {{total}} with estimated shipping. Weigh the parcel, check today's postal rate and confirm the shipping cost: then the customer gets the final total and how to pay.", "Open the order") }, LinkField: "link"),
        new(ShopNotifications.OrderReady, "A shop order is paid: clear and pack it", Staff(push: true), ["reference", "name", "link"],
            new Dictionary<string, NotificationTexts> { ["en"] = new("Order {{reference}} is paid", "Order paid: pack it",
                "{{name}}'s order {{reference}} is paid. Tick the export checklist, pack and ship it.", "Open the order") }, LinkField: "link"),
    ];
}
