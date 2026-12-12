/* Özgün okuma alıştırmaları. Metin kimlikleri ve seçenek sırası yerel kaydın parçasıdır.
   Sorular [kök, seçenekler, doğru seçenek (sıfır tabanlı), çözüm] biçimindedir.
   Sözlükte anahtar metindeki biçim, değer [madde başı, bağlama özgü karşılık]. */
window.YDS_OKUMA = {
  ekAnlam: {
    lengthen: 'uzatmak', shorten: 'kısaltmak', concisely: 'özlü biçimde',
    'at length': 'uzun uzadıya', avert: 'önlemek', enlarge: 'büyütmek',
    dependable: 'güvenilir', compliment: 'iltifat, övgü; iltifat etmek'
  },
  metinler: [
    {
      id: 'kutuphane', duzey: 'B1', konu: 'Toplum', baslik: 'A Library on Wheels',
      en: [
        'When the only library in a small town closed for repairs, a teacher turned an old bus into a reading room. Every morning, she drove it to a different neighbourhood. Visitors could borrow books or sit inside and read.',
        'At first, only children came. Then the teacher decided to extend the opening hours until seven in the evening. This simple change allowed people to visit the bus after work. When the library opened again, the town kept the bus for areas far from the centre.'
      ],
      tr: [
        'Küçük bir kasabanın tek kütüphanesi tadilat için kapanınca bir öğretmen eski bir otobüsü okuma salonuna dönüştürdü. Her sabah onu farklı bir mahalleye götürdü. Ziyaretçiler kitap ödünç alabiliyor veya içeride oturup okuyabiliyordu.',
        'İlk başta yalnızca çocuklar geldi. Öğretmen daha sonra açılış süresini akşam yediye kadar uzatmaya karar verdi. Bu basit değişiklik, insanların iş çıkışında otobüse gelmesini sağladı. Kütüphane yeniden açılınca kasaba, merkezden uzak bölgeler için otobüsü kullanmayı sürdürdü.'
      ],
      sozluk: { repairs: ['repair', 'onarım çalışmaları'], borrow: ['borrow', 'ödünç almak'], extend: ['extend', 'süreyi uzatmak'], allowed: ['allow', 'olanak sağladı'], kept: ['keep', 'kullanmaya devam etti'] },
      sorular: [
        ['Why did more adults start visiting the bus?', ['It began to sell books.', 'It moved to a larger town.', 'It stayed open after work.', 'It stopped visiting schools.', 'It offered free transport.'], 2, 'Öğretmen çalışma saatlerini akşam yediye kadar uzatınca yetişkinler iş çıkışında gelebildi.'],
        ['What can we infer from the decision to keep the bus?', ['It made books more accessible in distant areas.', 'The repairs were never finished.', 'All readers preferred the bus.', 'The library had too few books.', 'The teacher planned to leave town.'], 0, 'Son cümledeki “areas far from the centre”, gezici kütüphanenin merkezden uzak mahallelere ulaştığını gösterir.']
      ]
    },
    {
      id: 'tohum', duzey: 'B1', konu: 'Doğa', baslik: 'Seeds for Next Spring',
      en: [
        'Each spring, members of a gardening club used to buy seeds from a shop. One year the shop ran out of a popular type of tomato seed. A member offered to share some seeds she had saved from her own garden.',
        'The following autumn, the club held its first seed exchange. Everyone wrote the name of the plant and the date on a small paper bag. A year later, members added notes about which plants grew well in the shade. These notes helped new gardeners choose plants for their balconies.'
      ],
      tr: [
        'Bir bahçecilik kulübünün üyeleri her bahar bir dükkândan tohum alırdı. Bir yıl dükkânda çok sevilen bir domates türünün tohumu tükendi. Bir üye kendi bahçesinden sakladığı tohumların bir kısmını paylaşmayı önerdi.',
        'Sonraki sonbaharda kulüp ilk tohum takasını düzenledi. Herkes küçük bir kâğıt torbaya bitkinin adını ve tarihi yazdı. Bir yıl sonra üyeler, gölgede hangi bitkilerin iyi yetiştiğiyle ilgili notlar ekledi. Bu notlar yeni bahçıvanların balkonları için bitki seçmesine yardımcı oldu.'
      ],
      sozluk: { share: ['share', 'paylaşmak'], saved: ['save', 'saklamıştı'], exchange: ['exchange', 'takas'], shade: ['shade', 'gölge'], choose: ['choose', 'seçmek'] },
      sorular: [
        ['What first led a member to share seeds?', ['A new shop opened.', 'Her balcony was too small.', 'The club asked her to sell tomatoes.', 'The shop had no more seeds of a particular type.', 'She needed to identify an unknown plant.'], 3, '“Ran out of” bir şeyin tükendiğini anlatır. Aranan domates tohumu dükkânda kalmamıştı.'],
        ['How did the notes help beginners?', ['They gave the addresses of shops.', 'They described suitable growing conditions.', 'They explained how to make bags.', 'They listed the cost of each seed.', 'They announced the next meeting.'], 1, 'Gölgede iyi yetişen bitkilere ilişkin notlar uygun yetişme koşullarını anlatıyor.']
      ]
    },
    {
      id: 'muzik', duzey: 'B1', konu: 'Kültür', baslik: 'Music at the Market',
      en: [
        'A group of students wanted to perform at the local market. They chose a quiet corner near the entrance and began to play at noon. Few shoppers stopped to listen because most were in a hurry to buy lunch.',
        'The next week, the group tried a bench near the food stalls at the same time of day. People eating their lunch stayed to hear several songs. The students later agreed that the new location was more important than the size of their audience on any single day.'
      ],
      tr: [
        'Bir grup öğrenci mahalle pazarında müzik yapmak istedi. Girişe yakın sessiz bir köşe seçip öğle vakti çalmaya başladılar. Çoğu öğle yemeği almaya yetişmeye çalıştığından çok az kişi durup dinledi.',
        'Ertesi hafta grup günün aynı saatinde yiyecek tezgâhlarının yanındaki bir bankı denedi. Öğle yemeğini yiyenler kalıp birkaç şarkı dinledi. Öğrenciler daha sonra yeni konumun, tek bir gündeki dinleyici sayısından daha önemli olduğu konusunda anlaştı.'
      ],
      sozluk: { perform: ['perform', 'sahne almak'], entrance: ['entrance', 'giriş'], hurry: ['hurry', 'acele'], location: ['location', 'konum'], audience: ['audience', 'dinleyiciler'] },
      sorular: [
        ['What did the students change in the second week?', ['Their instruments', 'The market hours', 'The songs they played', 'The price of lunch', 'Their place in the market'], 4, 'Saat aynı kaldı. Öğrenciler girişteki köşeden yiyecek tezgâhlarının yanına geçti.'],
        ['Why did people near the stalls listen for longer?', ['The students played more quietly.', 'They had already stopped to eat.', 'The market entrance was closed.', 'The music began much earlier.', 'The group offered free food.'], 1, '“People eating their lunch” ifadesi bu ziyaretçilerin yemek için zaten durmuş olduğunu gösterir.']
      ]
    },
    {
      id: 'kent', duzey: 'B2', konu: 'Kent yaşamı', baslik: 'The Shorter Route',
      en: [
        'City planners expected a new footbridge to reduce the time people spent walking to the station. Although the bridge cut nearly five minutes off the journey, a survey revealed that many commuters still preferred the longer route through the park.',
        'Interviews suggested that the design of the bridge was partly responsible. Its steep ramps were difficult to climb with a bicycle, and the lack of shade made the crossing uncomfortable in summer. Some walkers, however, simply enjoyed the chance to meet neighbours in the park. The planners decided to improve access to the bridge while keeping both routes open.'
      ],
      tr: [
        'Kent planlamacıları yeni bir yaya köprüsünün insanların istasyona yürürken geçirdiği süreyi azaltmasını bekliyordu. Köprü yolculuğu yaklaşık beş dakika kısaltsa da bir anket, işe gidip gelen pek çok kişinin hâlâ parktan geçen daha uzun yolu tercih ettiğini ortaya koydu.',
        'Görüşmeler, köprü tasarımının bunda kısmen payı olduğuna işaret etti. Dik rampaları bisikletle çıkmak zordu ve gölge olmaması yazın geçişi rahatsız edici hâle getiriyordu. Ancak bazı yayalar da yalnızca parkta komşularıyla karşılaşma fırsatından hoşlanıyordu. Planlamacılar iki yolu da açık tutup köprüye erişimi iyileştirmeye karar verdi.'
      ],
      sozluk: { reduce: ['reduce', 'azaltmak'], although: ['although', '…mesine rağmen'], revealed: ['reveal', 'ortaya koydu'], steep: ['steep', 'dik'], access: ['access', 'erişim'] },
      sorular: [
        ['What surprised the planners about the bridge?', ['It took longer to build than expected.', 'It made journeys longer.', 'The time saving did not attract all walkers.', 'Its ramps were popular with cyclists.', 'It reduced the number of trains.'], 2, 'Beş dakikalık kazanca rağmen birçok kişi uzun yolu seçti. “Although” bu beklenti farkını vurgular.'],
        ['Why might improving the ramps fail to change some walkers’ choices?', ['The park offers opportunities for social contact.', 'The bridge closes every summer.', 'The park is closer to the station.', 'The station will soon be moved.', 'Cars are allowed on the bridge.'], 0, 'Rampalar düzeltilse bile komşularıyla karşılaşmayı sevenler parkı seçebilir.']
      ]
    },
    {
      id: 'ceviri', duzey: 'B2', konu: 'Dil', baslik: 'A Joke in Two Languages',
      en: [
        'A theatre company preparing a comedy in a second language noticed that a particular joke always failed during rehearsals. The translation was accurate, yet it depended on the audience recognising the name of a television presenter who was unknown in the new setting.',
        'Rather than remove the joke, the translator replaced the name with that of a familiar local figure. The actors also paused briefly before the final line. When the audience laughed, the director attributed the success to the new reference. The translator was less certain, pointing out that the timing had changed as well.'
      ],
      tr: [
        'Bir komediyi ikinci bir dilde sahnelemeye hazırlanan tiyatro topluluğu, belirli bir şakanın provalarda hep karşılıksız kaldığını fark etti. Çeviri doğruydu ama şakanın anlaşılması, seyircilerin yeni ortamda tanınmayan bir televizyon sunucusunun adını bilmesine bağlıydı.',
        'Çevirmen şakayı çıkarmak yerine adı, yerel olarak tanınan birinin adıyla değiştirdi. Oyuncular da son replikten önce kısa bir duraklama yaptı. İzleyiciler gülünce yönetmen başarıyı yeni göndermeye bağladı. Çevirmen ise zamanlamanın da değiştiğini belirterek daha temkinli davrandı.'
      ],
      sozluk: { accurate: ['accurate', 'doğru, hatasız'], yet: ['yet', 'ancak'], familiar: ['familiar', 'tanıdık'], briefly: ['briefly', 'kısa süreliğine'], attributed: ['attribute', 'bir nedene bağladı'] },
      sorular: [
        ['Why was an accurate translation insufficient at first?', ['The actors forgot the final line.', 'The new audience lacked a cultural reference.', 'The joke had been removed.', 'The director misunderstood the plot.', 'The audience recognised the presenter too quickly.'], 1, 'İsim doğru çevrilmiş olsa bile seyircinin kişiyi tanıması gerekiyordu.'],
        ['What is the translator’s main reservation?', ['The local figure was unpopular.', 'The actors spoke too rapidly.', 'The final line had lost its original meaning.', 'Two changes were introduced together.', 'The director had missed the performance.'], 3, 'Hem gönderme hem zamanlama değiştiği için seyircinin tepkisini tek bir nedene bağlamak güç.']
      ]
    },
    {
      id: 'ses', duzey: 'B2', konu: 'Bilim', baslik: 'Listening to a Wetland',
      en: [
        'Volunteers placed sound recorders around a wetland to find out when frogs were most active. After a month, they found fewer calls on recordings made near a busy road. At first, the team assumed that the road had a negative effect on the number of frogs living nearby.',
        'One volunteer suggested an alternative explanation. Traffic noise might prevent the devices from picking up quieter calls. To test this idea, the team played the same recorded call at a fixed distance from each device. The recorders near the road missed the signal more often, particularly during rush hour.'
      ],
      tr: [
        'Gönüllüler kurbağaların en hareketli olduğu zamanı belirlemek için bir sulak alanın çevresine ses kayıt cihazları yerleştirdi. Bir ay sonra yoğun bir yolun yakınında alınan kayıtlarda daha az kurbağa sesi buldular. Başta ekip, yolun yakınlarda yaşayan kurbağa sayısını olumsuz etkilediğini varsaydı.',
        'Bir gönüllü alternatif bir açıklama sundu. Trafik gürültüsü cihazların daha hafif sesleri kaydetmesini engelliyor olabilirdi. Ekip bunu sınamak için aynı ses kaydını her cihazdan sabit bir uzaklıkta çaldı. Yolun yakınındaki cihazlar özellikle trafiğin yoğun olduğu saatlerde sinyali daha sık kaçırdı.'
      ],
      sozluk: { assumed: ['assume', 'varsaydı'], effect: ['effect', 'etki'], alternative: ['alternative', 'başka bir olasılık sunan'], prevent: ['prevent', 'engellemek'], particularly: ['particularly', 'özellikle'] },
      sorular: [
        ['What did the second experiment assess?', ['How far frogs could travel', 'Which frogs produced the loudest calls', 'When the road had been built', 'Why volunteers preferred the wetland', 'How reliably each device detected a known sound'], 4, 'Aynı ses sabit uzaklıktan çalınarak cihazların sesi saptayabilme düzeyi karşılaştırıldı.'],
        ['Which conclusion is best supported by the results?', ['Frogs always avoid traffic.', 'The road increases the frog population.', 'Some differences in call counts may reflect recording conditions.', 'All devices failed equally often.', 'Frogs call only during rush hour.'], 2, 'Sesin kayda girmemesi kurbağa sayısının azlığını tek başına göstermez.']
      ]
    },
    {
      id: 'arsiv', duzey: 'C1', konu: 'Tarih', baslik: 'What an Archive Leaves Out',
      en: [
        'While cataloguing letters from a nineteenth-century trading port, a historian noticed that complaints about delayed shipments became remarkably scarce after a new harbour office opened. The apparent decline seemed to support an official claim that administrative reforms had improved the reliability of the service.',
        'A closer examination of the archive, however, revealed a change in procedure. Merchants who had previously addressed their complaints to the town council were now required to submit them directly to the harbour office. Whereas the council had preserved its correspondence, the office had routinely discarded letters once a dispute was settled.',
        'The historian could therefore establish that the reform had altered the fate of the documents. Whether it had also altered the experience of the merchants would have to be investigated through independent records, such as the accounts kept by individual firms.'
      ],
      tr: [
        'Bir tarihçi on dokuzuncu yüzyılda bir ticaret limanından gönderilen mektupları sınıflandırırken yeni liman dairesi açıldıktan sonra geciken sevkiyatlarla ilgili şikâyetlerin belirgin biçimde seyrekleştiğini fark etti. Görünürdeki düşüş, idari reformların hizmetin güvenilirliğini artırdığı yönündeki resmî iddiayı destekler gibiydi.',
        'Ancak arşiv daha yakından incelendiğinde yöntemin değiştiği ortaya çıktı. Önceden şikâyetlerini belediye meclisine ileten tüccarların artık bunları doğrudan liman dairesine sunmaları gerekiyordu. Meclis yazışmalarını saklarken daire, anlaşmazlık çözülünce mektupları düzenli olarak atmıştı.',
        'Dolayısıyla tarihçi reformun belgelerin akıbetini değiştirdiğini saptayabiliyordu. Tüccarların deneyimini de değiştirip değiştirmediğini ise şirketlerin ayrı ayrı tuttuğu hesaplar gibi bağımsız kayıtlarla araştırmak gerekecekti.'
      ],
      sozluk: { scarce: ['scarce', 'az bulunur, seyrek'], apparent: ['apparent', 'görünürdeki'], decline: ['decline', 'düşüş'], whereas: ['whereas', 'oysa, …iken'], preserved: ['preserve', 'saklamıştı'], discarded: ['discard', 'elden çıkarmıştı'], establish: ['establish', 'saptamak'] },
      sorular: [
        ['What undermines the initial interpretation of the decline?', ['The two institutions retained letters differently.', 'The port had ceased trading.', 'Merchants were forbidden to complain.', 'The council exaggerated the number of ships.', 'The firms had destroyed their accounts.'], 0, 'Kurumların mektupları saklama politikaları farklıydı. Arşivdeki azalma hizmetteki değişimi doğrudan ölçmüyor.'],
        ['Why does the author mention firms’ accounts?', ['To explain why merchants preferred the council', 'To calculate the cost of the reform', 'To identify who discarded the letters', 'To suggest another way of assessing delivery performance', 'To argue that all official claims are false'], 3, 'Son paragraf, sevkiyatların gerçekten düzelip düzelmediğini bağımsız kayıtlardan araştırmayı öneriyor.']
      ]
    },
    {
      id: 'emek', duzey: 'C1', konu: 'Ekonomi', baslik: 'The Cost of a Faster Queue',
      en: [
        'A retailer evaluating a new checkout system chose the average time between scanning the first item and issuing a receipt as its principal measure of efficiency. By this criterion the system was an unequivocal success. The time required per transaction fell by almost a third, even though the average number of items purchased remained stable.',
        'What the measure failed to capture was the work transferred to customers. Before reaching the counter, they were now expected to weigh produce and attach printed labels to it. Customers unfamiliar with the scales often queued twice, first to obtain assistance and then to pay.',
        'Whether the system saved time thus depended on whose time was counted and where the measurement began. A subsequent review followed customers from the moment they selected their last item until they left the shop.'
      ],
      tr: [
        'Yeni bir kasa sistemini değerlendiren perakendeci, verimliliğin temel ölçütü olarak ilk ürünün okutulması ile fişin kesilmesi arasındaki ortalama süreyi seçti. Bu ölçüte göre sistem tartışmasız başarılıydı. Satın alınan ortalama ürün sayısı sabit kalmasına rağmen işlem başına süre neredeyse üçte bir oranında azaldı.',
        'Ölçümün yansıtmadığı nokta müşterilere devredilen işti. Müşterilerin artık kasaya ulaşmadan önce sebze ve meyveleri tartmaları ve üzerlerine basılı etiket yapıştırmaları bekleniyordu. Tartıya alışık olmayan müşteriler sık sık biri yardım almak, diğeri ödeme yapmak için iki kez sıraya giriyordu.',
        'Bu nedenle sistemin zaman kazandırıp kazandırmadığı, kimin zamanının hesaba katıldığına ve ölçümün nerede başladığına bağlıydı. Daha sonraki bir incelemede müşteriler son ürünlerini seçtikleri andan mağazadan çıkana kadar takip edildi.'
      ],
      sozluk: { principal: ['principal', 'başlıca, temel'], efficiency: ['efficiency', 'verimlilik'], stable: ['stable', 'sabit'], capture: ['capture', 'yansıtmak'], assistance: ['assistance', 'yardım'], subsequent: ['subsequent', 'daha sonraki'] },
      sorular: [
        ['In what sense was the original measure limited?', ['It ignored changes in the number of items bought.', 'It relied entirely on customers’ memories.', 'It measured only the longest transactions.', 'It included time spent choosing products.', 'It excluded tasks performed before scanning began.'], 4, 'İlk ölçüm kasada başlıyordu. Tartma ve etiketleme gibi önceki işler bu süreye girmiyordu.'],
        ['Which statement best reflects the author’s position?', ['The new checkout clearly increased everyone’s workload.', 'The choice of measurement can shape a judgement of efficiency.', 'Customers should never use scales without help.', 'A fall in transaction time proves a saving for shoppers.', 'Retailers must abandon automatic systems.'], 1, 'Yazar kasadaki azalmayı kabul ediyor, ama verimlilik değerlendirmesinin ölçüm sınırlarına bağlı olduğunu söylüyor.']
      ]
    },
    {
      id: 'muzeler', duzey: 'C1', konu: 'Sanat', baslik: 'When Labels Come Last',
      en: [
        'At a small gallery, visitors were initially given a brief account of the artist’s intentions before viewing each painting. Curators suspected that these accounts, though informative, might constrain what visitors noticed. They therefore moved the labels behind sliding panels and invited visitors to uncover them only after forming an initial impression.',
        'The comments collected under the revised arrangement referred to a wider range of visual details. It was tempting to attribute this diversity to the delayed introduction of expert opinion. Yet the invitation itself had explicitly asked visitors to examine the paintings closely, an instruction absent from the earlier arrangement.',
        'To distinguish between these influences, the curators proposed giving every visitor the same prompt while varying only the point at which the accompanying text became available. The aim was to determine when guidance was most useful, rather than whether galleries should dispense with it altogether.'
      ],
      tr: [
        'Küçük bir galeride ziyaretçilere başlangıçta her tabloyu görmeden önce sanatçının niyetleri kısaca anlatılıyordu. Küratörler bu açıklamaların bilgi vermekle birlikte ziyaretçilerin fark ettiklerini sınırlayabileceğini düşündü. Bu nedenle etiketleri sürgülü panellerin arkasına yerleştirip ziyaretçilerden ilk izlenimlerini edindikten sonra açmalarını istedi.',
        'Yeni düzende toplanan yorumlar daha çeşitli görsel ayrıntılara değiniyordu. Bu çeşitliliği uzman görüşünün geç verilmesine bağlamak cazipti. Ancak yeni yönerge ziyaretçilerden açıkça tabloları dikkatle incelemelerini istemişti. Önceki düzende böyle bir yönerge yoktu.',
        'Bu etkileri ayırt etmek için küratörler tüm ziyaretçilere aynı yönergeyi vermeyi, yalnızca açıklama metninin ne zaman erişilebilir olduğunu değiştirmeyi önerdi. Amaç, galerilerin rehberlikten bütünüyle vazgeçip geçmemesi konusunda karar vermekten ziyade rehberliğin en yararlı olduğu zamanı belirlemekti.'
      ],
      sozluk: { constrain: ['constrain', 'sınırlamak'], initial: ['initial', 'ilk'], diversity: ['diversity', 'çeşitlilik'], explicitly: ['explicitly', 'açıkça'], distinguish: ['distinguish', 'ayırt etmek'], guidance: ['guidance', 'rehberlik'] },
      sorular: [
        ['What alternative explanation is offered for the greater variety of comments?', ['The paintings themselves had been replaced.', 'Only experts were allowed to speak.', 'Visitors had been encouraged to look carefully.', 'The gallery had stopped collecting written responses.', 'The artists personally explained the exhibits.'], 2, 'İkinci paragraftaki “Yet” farklı bir etkiyi gündeme getiriyor. Yeni yönerge ayrıntılı incelemeyi teşvik etmişti.'],
        ['What would the proposed comparison keep constant?', ['The timing of access to the labels', 'The visual details each visitor noticed', 'The number of comments per visitor', 'The instruction given to visitors', 'The visitors’ prior knowledge of art'], 3, '“The same prompt” bütün ziyaretçilerin aynı yönergeyi alacağını belirtir. Değişen tek unsur açıklamanın sunulma zamanıdır.']
      ]
    }
  ],
  // [başlık, yakın anlam, karşıt anlam, paylaşılan anlamın bağlamı]
  anlamlar: [
    ['sufficient','adequate','insufficient','yeterlilik'], ['scarce','rare','abundant','bulunabilirlik'],
    ['reduce','decrease','increase','miktarı değiştirmek'], ['increase','raise','lower','bir miktarı yükseltmek'],
    ['decline','decrease','rise','miktarda düşüş'], ['reveal','disclose','conceal','bir bilgiyi açığa çıkarmak'],
    ['allow','permit','forbid','izin vermek'], ['extend','lengthen','shorten','süreyi değiştirmek'],
    ['keep','retain','discard','bir şeyi elde tutmak'], ['preserve','protect','destroy','korumak'],
    ['accurate','precise','inaccurate','ölçüm veya anlatım'], ['steep','sharp','gradual','bir değişimin hızı'],
    ['stable','steady','unstable','istikrar'], ['briefly','concisely','at length','kısa anlatım'],
    ['particularly','especially','','vurgu'], ['initial','first','final','sıra'], ['subsequent','later','previous','zaman sırası'],
    ['prevent','avert','','olumsuz bir sonucu önlemek'], ['assistance','help','','yardım'],
    ['familiar','well-known','unfamiliar','tanıdık olma'], ['location','position','','konum'],
    ['repair','fix','damage','bir nesneyi onarmak'], ['choose','select','','seçim yapmak'],
    ['effect','impact','','etki'], ['affect','influence','','etkilemek'], ['assume','suppose','','varsaymak'],
    ['distinguish','differentiate','confuse','birbirinden ayırmak'], ['establish','determine','','saptamak'],
    ['constrain','restrict','','sınırlamak'], ['diversity','variety','uniformity','çeşitlilik'],
    ['explicitly','clearly','implicitly','açık ifade'], ['guidance','advice','','yol gösterme'],
    ['principal','main','secondary','önem sırası'], ['significant','important','insignificant','önem'],
    ['beneficial','helpful','harmful','yarar'], ['essential','necessary','optional','gereklilik'],
    ['improve','enhance','worsen','niteliği değiştirmek'], ['rapid','fast','slow','hız'],
    ['expand','enlarge','shrink','boyut'], ['common','frequent','rare','sıklık'],
    ['reliable','dependable','unreliable','güvenilirlik'], ['temporary','short-term','permanent','kalıcılık'],
    ['support','back','oppose','bir fikre yaklaşım'], ['ability','capacity','inability','yapabilme'],
    ['evidence','indication','','bir iddiayı destekleyen bulgu'], ['obtain','acquire','lose','bir şeyi edinmek'],
    ['require','need','','ihtiyaç duymak'], ['frequently','often','rarely','sıklık'],
    ['despite','in spite of','','isim grubundan önce ödünleme'], ['although','even though','','yan cümleyle ödünleme']
  ],
  karisan: [
    ['affect','effect','Affect çoğunlukla “etkilemek” fiilidir. Etki anlamındaki isim effect’tir.','Prices affect demand. The effect is immediate.'],
    ['although','despite','Although sonrasında çekimli cümle, despite sonrasında isim grubu veya -ing biçimi kullanılır.','Although it rained, we left. Despite the rain, we left.'],
    ['principal','principle','Principal “başlıca” veya “müdür”, principle ise “ilke” anlamındadır.','Our principal concern is a matter of principle.'],
    ['borrow','lend','Borrow ödünç alanın, lend ise verenin eylemidir.','I borrow books from Ada. She lends them to me.'],
    ['rise','raise','Rise nesne almadan artışı anlatır. Raise bir şeyi yükseltmek anlamında nesne alır.','Prices rise when shops raise them.'],
    ['advice','advise','Advice sayılamayan isim, advise ise fiildir.','I advise you to seek advice.'],
    ['assume','presume','İkisi de varsayım bildirebilir. Presume çoğu kez bir dayanak bulunduğunu ima eder.','I presume he left because his coat is gone.'],
    ['economic','economical','Economic ekonomiyle ilgili, economical ise tasarruflu demektir.','Economic pressure made us choose a more economical car.'],
    ['historic','historical','Historic tarihe geçecek kadar önemli, historical ise tarihle ilgili demektir.','A historic speech became a historical source.'],
    ['adapt','adopt','Adapt uyarlamak veya uyum sağlamak, adopt benimsemek anlamına gelir.','We adopted a method and adapted it to our needs.'],
    ['accept','except','Accept kabul etmek anlamında bir fiildir. Except birini veya bir şeyi dışarıda bırakır.','We accept every payment method except cash.'],
    ['lose','loose','Lose kaybetmek anlamında fiil, loose genellikle gevşek anlamında sıfattır.','You may lose a loose button.'],
    ['complement','compliment','Complement tamamlamak, compliment övgüde bulunmak anlamına gelebilir.','The colours complement each other. She complimented the designer.'],
    ['effective','efficient','Effective hedefe ulaşıldığını, efficient ise kaynakların verimli kullanıldığını anlatır.','The method was effective but too costly to be efficient.'],
    ['sensitive','sensible','Sensitive duyarlı, sensible ise akla uygun anlamındadır.','A sensible policy protects sensitive data.'],
    ['access','assess','Access erişmek, assess değerlendirmek demektir.','We accessed the records to assess the damage.'],
    ['prevent','avoid','Prevent bir olayı engellemeyi, avoid ise bir şeyden kaçınmayı anlatır.','We closed the road to prevent delays and avoided the area.'],
    ['because','because of','Because ardından cümle, because of ardından isim grubu gelir.','We left because it rained. We left because of the rain.'],
    ['formerly','formally','Formerly geçmişte, formally ise resmî biçimde demektir.','The building was formerly a library. It formally reopened today.'],
    ['sufficient','efficient','Sufficient bir miktarın yeterliliğini, efficient ise kaynakların ne kadar verimli kullanıldığını belirtir.','We have sufficient time to find a more efficient method.']
  ]
};
