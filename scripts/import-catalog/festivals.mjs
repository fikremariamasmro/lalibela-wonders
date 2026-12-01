// The four festivals the tours are built around (docs/modules/catalog/domain-model.md#festivals). Dates follow the
// Ethiopian calendar or Orthodox Easter; the API computes each year's Gregorian dates. English is written to be
// reviewed; German and French are drafts for Dave and the team to check. Photos come from import-resources folders.
export const FESTIVALS = [
  {
    code: "genna", rule: "ethiopian", ethiopianMonth: 4, ethiopianDay: 29, startOffsetDays: -1, lengthDays: 2, places: ["lalibela"],
    photos: "Christmas-Celebration", sortOrder: 1,
    alt: "Pilgrims dressed in white gather around the rock-hewn churches of Lalibela for Genna",
    texts: {
      en: {
        name: "Genna (Ethiopian Christmas)",
        summary: "Ethiopian Orthodox Christmas, celebrated on 7 January. In Lalibela, pilgrims in white fill the rock-hewn churches for an all-night vigil.",
        body: "Genna is the Ethiopian Orthodox celebration of the birth of Christ, on 29 Tahsas in the Ethiopian calendar: 7 January in most years.\n\nNo place keeps it like Lalibela. In the days before, pilgrims walk in from across the highlands, many for days, and camp around the churches. On the eve, the town fills with people wrapped in white *netela* shawls, and the churches stay open through the night for prayer, chanting and the liturgy.\n\nAt dawn the priests sing and dance with drums and prayer staffs, and families break the forty-day Advent fast with a festive meal.\n\n## Travelling for Genna\n\nRooms in Lalibela fill months ahead, so plan early. Expect crowds, early mornings and long services; dress modestly and ask before you photograph people at prayer. Our guides grew up with the celebration and know where to stand.",
        highlights: ["The all-night vigil in the rock-hewn churches", "Thousands of pilgrims dressed in white", "Priests' dawn chants with drums and prayer staffs", "Breaking the Advent fast with a local family"],
      },
      de: {
        name: "Genna (Äthiopische Weihnacht)",
        summary: "Das äthiopisch-orthodoxe Weihnachtsfest am 7. Januar. In Lalibela füllen weiß gekleidete Pilger die Felsenkirchen zur nächtlichen Andacht.",
        body: "Genna ist das äthiopisch-orthodoxe Fest der Geburt Christi, am 29. Tahsas des äthiopischen Kalenders: in den meisten Jahren der 7. Januar.\n\nNirgends wird es gefeiert wie in Lalibela. In den Tagen davor kommen Pilger aus dem ganzen Hochland, viele tagelang zu Fuß, und lagern um die Kirchen. Am Vorabend ist die Stadt voller Menschen in weißen *Netela*-Tüchern; die Kirchen bleiben die ganze Nacht für Gebet, Gesang und Liturgie geöffnet.\n\nIm Morgengrauen singen und tanzen die Priester mit Trommeln und Gebetsstäben, und die Familien beenden das vierzigtägige Adventsfasten mit einem Festessen.\n\n## Reisen zu Genna\n\nUnterkünfte in Lalibela sind Monate im Voraus belegt – planen Sie früh. Rechnen Sie mit vielen Menschen, frühen Morgen und langen Gottesdiensten; kleiden Sie sich zurückhaltend und fragen Sie, bevor Sie Betende fotografieren. Unsere Guides sind mit dem Fest aufgewachsen und wissen, wo man am besten steht.",
        highlights: ["Die nächtliche Andacht in den Felsenkirchen", "Tausende weiß gekleidete Pilger", "Gesänge der Priester mit Trommeln und Gebetsstäben im Morgengrauen", "Das Ende des Adventsfastens mit einer Familie vor Ort"],
      },
      fr: {
        name: "Genna (Noël éthiopien)",
        summary: "Le Noël orthodoxe éthiopien, célébré le 7 janvier. À Lalibela, des pèlerins vêtus de blanc emplissent les églises rupestres pour une veillée nocturne.",
        body: "Genna est la fête orthodoxe éthiopienne de la naissance du Christ, le 29 tahsas du calendrier éthiopien : le 7 janvier la plupart des années.\n\nAucun lieu ne la célèbre comme Lalibela. Les jours précédents, des pèlerins arrivent de tous les hauts plateaux, souvent après des jours de marche, et campent autour des églises. La veille, la ville se remplit de personnes enveloppées dans des châles blancs, les *netela*, et les églises restent ouvertes toute la nuit pour la prière, les chants et la liturgie.\n\nÀ l'aube, les prêtres chantent et dansent au son des tambours, bâtons de prière à la main, et les familles rompent le jeûne de quarante jours de l'Avent par un repas de fête.\n\n## Voyager pour Genna\n\nLes chambres de Lalibela sont réservées des mois à l'avance : prévoyez tôt. Attendez-vous à la foule, aux levers matinaux et à de longs offices ; habillez-vous sobrement et demandez avant de photographier les fidèles. Nos guides ont grandi avec cette fête et savent où se placer.",
        highlights: ["La veillée nocturne dans les églises rupestres", "Des milliers de pèlerins vêtus de blanc", "Les chants des prêtres à l'aube, tambours et bâtons de prière", "La fin du jeûne de l'Avent avec une famille du lieu"],
      },
    },
  },
  {
    code: "timket", rule: "ethiopian", ethiopianMonth: 5, ethiopianDay: 11, startOffsetDays: -1, lengthDays: 3, places: ["gonder", "lalibela"],
    photos: "Epiphany", sortOrder: 2,
    alt: "Priests in coloured robes and crowds in white during the Timket procession",
    texts: {
      en: {
        name: "Timket (Epiphany)",
        summary: "Three days in January that celebrate the baptism of Christ, with processions, an overnight vigil by the water and a joyful dawn blessing.",
        body: "Timket marks the baptism of Christ in the Jordan, on 11 Tir in the Ethiopian calendar: 19 January in most years. It is one of Ethiopia's most colourful festivals and is listed by UNESCO as intangible cultural heritage.\n\nOn the eve, *Ketera*, each church's *tabot* (a replica of the Ark of the Covenant), wrapped in rich cloth, is carried by priests to a pool or river, with crowds singing and dancing alongside. The faithful keep vigil there through the night.\n\nAt dawn the water is blessed and sprinkled over the crowd, and many step in to renew their baptismal vows. The tabots then return to their churches in procession, and the celebration continues on the third day with the feast of Saint Michael.\n\n## Where to see it\n\nGonder's Fasilides' Bath, filled for the occasion, draws the largest crowds; Lalibela's celebration is quieter and deeply devout. We can plan your trip around either, or both.",
        highlights: ["The tabot processions on the eve", "An overnight vigil by the water", "The dawn blessing at Fasilides' Bath in Gonder", "Music, dancing and celebration on Saint Michael's day"],
      },
      de: {
        name: "Timket (Epiphanias)",
        summary: "Drei Tage im Januar zur Taufe Christi, mit Prozessionen, einer Nachtwache am Wasser und einem fröhlichen Segen im Morgengrauen.",
        body: "Timket erinnert an die Taufe Christi im Jordan, am 11. Tir des äthiopischen Kalenders: in den meisten Jahren der 19. Januar. Es ist eines der farbenprächtigsten Feste Äthiopiens und gehört zum immateriellen Kulturerbe der UNESCO.\n\nAm Vorabend, *Ketera*, tragen Priester den *Tabot* jeder Kirche – eine Nachbildung der Bundeslade, in kostbare Tücher gehüllt – zu einem Becken oder Fluss, begleitet von singenden und tanzenden Menschen. Die Gläubigen wachen dort die ganze Nacht.\n\nIm Morgengrauen wird das Wasser gesegnet und über die Menge gesprengt; viele steigen hinein, um ihr Taufgelübde zu erneuern. Danach kehren die Tabots in Prozession in ihre Kirchen zurück, und am dritten Tag geht das Fest mit dem Tag des heiligen Michael weiter.\n\n## Wo man es erlebt\n\nDas für das Fest gefüllte Bad des Fasilidas in Gonder zieht die meisten Menschen an; in Lalibela wird ruhiger und sehr andächtig gefeiert. Wir planen Ihre Reise um das eine oder beide.",
        highlights: ["Die Tabot-Prozessionen am Vorabend", "Eine Nachtwache am Wasser", "Der Segen im Morgengrauen am Bad des Fasilidas in Gonder", "Musik, Tanz und Feier am Tag des heiligen Michael"],
      },
      fr: {
        name: "Timket (Épiphanie)",
        summary: "Trois jours de janvier qui célèbrent le baptême du Christ : processions, veillée nocturne au bord de l'eau et bénédiction joyeuse à l'aube.",
        body: "Timket commémore le baptême du Christ dans le Jourdain, le 11 tir du calendrier éthiopien : le 19 janvier la plupart des années. C'est l'une des fêtes les plus colorées d'Éthiopie, inscrite par l'UNESCO au patrimoine culturel immatériel.\n\nLa veille, *Ketera*, les prêtres portent le *tabot* de chaque église – une réplique de l'Arche d'alliance, enveloppée d'étoffes précieuses – jusqu'à un bassin ou une rivière, accompagnés de la foule qui chante et danse. Les fidèles y veillent toute la nuit.\n\nÀ l'aube, l'eau est bénie et aspergée sur la foule ; beaucoup y entrent pour renouveler leurs vœux de baptême. Les tabots regagnent ensuite leurs églises en procession, et la fête se poursuit le troisième jour avec la Saint-Michel.\n\n## Où la vivre\n\nLe bain de Fasilidas à Gondar, rempli pour l'occasion, attire la plus grande foule ; à Lalibela, la célébration est plus calme et profondément fervente. Nous organisons votre voyage autour de l'une ou des deux.",
        highlights: ["Les processions des tabots la veille", "Une veillée nocturne au bord de l'eau", "La bénédiction de l'aube au bain de Fasilidas à Gondar", "Musique, danses et fête à la Saint-Michel"],
      },
    },
  },
  {
    code: "meskel", rule: "ethiopian", ethiopianMonth: 1, ethiopianDay: 17, startOffsetDays: -1, lengthDays: 2, places: ["lalibela"],
    photos: null, sortOrder: 3,
    alt: null,
    texts: {
      en: {
        name: "Meskel (Finding of the True Cross)",
        summary: "At the end of September, towering bonfires called Demera are lit across Ethiopia to remember the finding of the True Cross.",
        body: "Meskel, on 17 Meskerem in the Ethiopian calendar (27 September in most years), remembers Empress Helena's finding of the True Cross. Tradition says the smoke of her fire showed her where to dig. It is listed by UNESCO as intangible cultural heritage.\n\nOn the eve, communities build a tall *Demera* of poles topped with yellow Meskel daisies. After prayers and songs, it is lit at dusk; people watch which way it falls, and the next morning many mark their foreheads with its ash.\n\nMeskel comes as the rains end and the highlands turn green and gold with flowers: a beautiful time to travel in the north.",
        highlights: ["The Demera bonfire lit at dusk", "Yellow Meskel daisies across the highlands", "Songs and processions with the clergy", "Green landscapes at the end of the rainy season"],
      },
      de: {
        name: "Meskel (Auffindung des Wahren Kreuzes)",
        summary: "Ende September werden in ganz Äthiopien hohe Feuer, Demera genannt, zur Erinnerung an die Auffindung des Wahren Kreuzes entzündet.",
        body: "Meskel am 17. Meskerem des äthiopischen Kalenders (in den meisten Jahren der 27. September) erinnert an die Auffindung des Wahren Kreuzes durch Kaiserin Helena. Der Überlieferung nach zeigte ihr der Rauch ihres Feuers, wo sie graben sollte. Das Fest gehört zum immateriellen Kulturerbe der UNESCO.\n\nAm Vorabend errichten die Gemeinden eine hohe *Demera* aus Stangen, gekrönt von gelben Meskel-Blumen. Nach Gebeten und Gesängen wird sie in der Dämmerung entzündet; man achtet darauf, in welche Richtung sie fällt, und am nächsten Morgen zeichnen sich viele mit ihrer Asche ein Kreuz auf die Stirn.\n\nMeskel fällt ans Ende der Regenzeit, wenn das Hochland grün und goldgelb blüht: eine wunderbare Reisezeit für den Norden.",
        highlights: ["Das Demera-Feuer in der Abenddämmerung", "Gelbe Meskel-Blumen im ganzen Hochland", "Gesänge und Prozessionen mit den Priestern", "Grüne Landschaften am Ende der Regenzeit"],
      },
      fr: {
        name: "Meskel (Invention de la Vraie Croix)",
        summary: "Fin septembre, de grands feux appelés Demera s'allument dans toute l'Éthiopie en mémoire de la découverte de la Vraie Croix.",
        body: "Meskel, le 17 meskerem du calendrier éthiopien (le 27 septembre la plupart des années), commémore la découverte de la Vraie Croix par l'impératrice Hélène. Selon la tradition, la fumée de son feu lui indiqua où creuser. La fête est inscrite par l'UNESCO au patrimoine culturel immatériel.\n\nLa veille, les communautés dressent une haute *Demera* de perches couronnée de marguerites jaunes de Meskel. Après les prières et les chants, on l'allume au crépuscule ; on observe de quel côté elle tombe, et le lendemain matin beaucoup se marquent le front de sa cendre.\n\nMeskel arrive à la fin des pluies, quand les hauts plateaux se couvrent de vert et de fleurs dorées : un très beau moment pour voyager dans le nord.",
        highlights: ["Le feu de Demera allumé au crépuscule", "Les marguerites jaunes de Meskel sur les hauts plateaux", "Chants et processions avec le clergé", "Des paysages verts à la fin de la saison des pluies"],
      },
    },
  },
  {
    code: "fasika", rule: "easter", easterOffsetDays: 0, startOffsetDays: -1, lengthDays: 2, places: ["lalibela"],
    photos: null, sortOrder: 4,
    alt: null,
    texts: {
      en: {
        name: "Fasika (Ethiopian Easter)",
        summary: "Ethiopian Orthodox Easter ends a 55-day fast with a candle-lit vigil through Saturday night and a joyful feast at dawn.",
        body: "Fasika, Ethiopian Orthodox Easter, follows the Orthodox calendar and usually falls in April or early May. It closes *Hudade*, the 55-day Lenten fast without meat or dairy.\n\nOn Saturday evening, the faithful gather in church dressed in white, holding thin candles, for a service that lasts until about three in the morning, when the Resurrection is proclaimed. Families then go home to break the fast together, often with chicken stew and *injera*, and the day is spent visiting relatives and friends.\n\nIn Lalibela, the Holy Week services in the rock-hewn churches are moving to witness, and the town is calmer than at Genna or Timket.",
        highlights: ["The candle-lit Easter vigil", "Holy Week services in the rock-hewn churches", "Breaking the long fast with a family feast", "A quieter festival than Genna or Timket"],
      },
      de: {
        name: "Fasika (Äthiopisches Ostern)",
        summary: "Das äthiopisch-orthodoxe Osterfest beendet ein 55-tägiges Fasten mit einer Kerzenwache in der Samstagnacht und einem fröhlichen Festmahl im Morgengrauen.",
        body: "Fasika, das äthiopisch-orthodoxe Osterfest, folgt dem orthodoxen Kalender und fällt meist in den April oder Anfang Mai. Es beendet *Hudade*, die 55-tägige Fastenzeit ohne Fleisch und Milchprodukte.\n\nAm Samstagabend versammeln sich die Gläubigen in Weiß und mit dünnen Kerzen in der Kirche, zu einem Gottesdienst, der bis etwa drei Uhr morgens dauert, wenn die Auferstehung verkündet wird. Danach brechen die Familien gemeinsam das Fasten, oft mit Hühnereintopf und *Injera*, und der Tag gehört Besuchen bei Verwandten und Freunden.\n\nIn Lalibela sind die Gottesdienste der Karwoche in den Felsenkirchen bewegend, und die Stadt ist ruhiger als zu Genna oder Timket.",
        highlights: ["Die Osternacht bei Kerzenlicht", "Gottesdienste der Karwoche in den Felsenkirchen", "Das Ende des langen Fastens mit einem Familienfest", "Ein ruhigeres Fest als Genna oder Timket"],
      },
      fr: {
        name: "Fasika (Pâques éthiopiennes)",
        summary: "Les Pâques orthodoxes éthiopiennes closent un jeûne de 55 jours par une veillée aux chandelles le samedi soir et une fête joyeuse à l'aube.",
        body: "Fasika, la Pâque orthodoxe éthiopienne, suit le calendrier orthodoxe et tombe le plus souvent en avril ou début mai. Elle clôt *Hudade*, le jeûne de carême de 55 jours sans viande ni produits laitiers.\n\nLe samedi soir, les fidèles se rassemblent à l'église vêtus de blanc, de fins cierges à la main, pour un office qui dure jusque vers trois heures du matin, quand la Résurrection est proclamée. Les familles rentrent alors rompre le jeûne ensemble, souvent avec un ragoût de poulet et de l'*injera*, et la journée se passe en visites aux proches.\n\nÀ Lalibela, les offices de la Semaine sainte dans les églises rupestres sont émouvants, et la ville est plus calme qu'à Genna ou Timket.",
        highlights: ["La veillée pascale aux chandelles", "Les offices de la Semaine sainte dans les églises rupestres", "La fin du long jeûne par un repas de famille", "Une fête plus calme que Genna ou Timket"],
      },
    },
  },
];
