// Original cooking suggestions, not a prescribed nutrition or weight-loss plan.
// Each line contains title | approximate active minutes | ingredients | method.
const groups={
Breakfast:`
Kharabath Karnataka style|25|semolina, onion, tomato, peas, mustard seeds, curry leaves, vangi bath powder, cashews|Toast semolina. Temper mustard and curry leaves, soften vegetables with spice powder and water, then stir in semolina until cooked.
Maddur-style onion rotti|25|rice flour, semolina, onion, curry leaves, green chilli, water|Mix chopped onion, flour, spices and water into a soft dough; pat thin rounds and cook on a lightly oiled tawa.
Ragi malt breakfast bowl|15|ragi flour, milk, cardamom, banana, almonds|Whisk flour into cold water, simmer while stirring until cooked, add milk and cardamom; top with banana and almonds.
Jowar vegetable upma|25|jowar rava, carrot, beans, onion, ginger, curry leaves, cumin|Toast rava; temper spices, cook vegetables with water and stir in rava until tender.
Tomato avalakki|20|thick poha, tomatoes, onion, mustard seeds, curry leaves, turmeric, coriander|Rinse and drain poha; sauté tempering, onion and tomatoes until soft; toss with poha and heat through.
Karnataka gojjavalakki|25|thick poha, tamarind, jaggery, sesame, mustard seeds, rasam powder, peanuts|Coarsely crush poha, soak briefly in tamarind and spice mixture, then toss in a peanut and mustard tempering.
Sajjige with banana|20|semolina, milk, banana, cardamom, cashews|Toast semolina, gradually add hot milk while stirring, cook until soft and serve with sliced banana and cashews.
Carrot methi dosa|25|dosa batter, carrot, fenugreek leaves, cumin, ginger|Mix finely grated carrot and chopped methi into batter; spread on a hot tawa and cook both sides.
Cucumber neer dosa|25|soaked rice, coconut, cucumber, salt, water|Grind rice and coconut to a thin batter with cucumber; pour onto a hot pan, cover until set and fold.
Spinach rava idli|25|semolina, curd, chopped spinach, ginger, mustard seeds, fruit salt|Toast semolina, mix with curd and spinach, rest, fold in fruit salt and steam until set.
Kanchipuram-style idli|25|fermented idli batter, pepper, cumin, ginger, curry leaves, cashews|Temper crushed pepper, cumin and curry leaves; fold into batter and steam until firm.
Millet paniyaram|25|fermented millet batter, onion, carrot, mustard seeds, curry leaves|Temper onion and vegetables, mix with batter and cook in a paniyaram pan until golden on both sides.
Cornmeal pancakes|20|maize flour, curd, grated carrot, cumin, baking powder, water|Whisk a thick batter and cook small pancakes on a lightly oiled pan, turning when bubbles set.
Tomato oats upma|20|rolled oats, tomato, onion, peas, ginger, mustard seeds|Toast oats, sauté tempering and vegetables, add water and oats and simmer to desired texture.
Apple cardamom porridge|15|rolled oats, apple, milk, cardamom, raisins|Simmer oats in milk, add grated apple and cardamom; stir until soft and top with raisins.
Pear walnut breakfast oats|12|rolled oats, pear, milk, walnuts, cinnamon|Cook oats with milk; add chopped pear near the end and serve with walnuts and cinnamon.
Dates and sesame porridge|15|rolled oats, dates, milk, roasted sesame, cardamom|Simmer oats with milk and chopped dates, stir in cardamom and sprinkle sesame.
Savory barley breakfast|35|pearl barley, peas, carrot, onion, ginger, cumin|Cook barley until tender. Sauté onion, ginger, vegetables and cumin; fold in barley and season.
Millet sago patties|25|cooked millet, soaked sabudana, potato, cumin, peanuts, coriander|Mash potato with millet and drained sago, add spices and peanuts, shape patties and pan-cook both sides.
Potato peas paratha|35|whole wheat flour, boiled potato, peas, cumin, coriander, ajwain|Mash cooked potato and peas with spices. Stuff small dough balls, roll gently and cook on a tawa.
Carrot paneer paratha|35|whole wheat flour, paneer, carrot, coriander, cumin|Knead dough; fill with grated paneer, carrot and spices, roll and toast both sides.
Radish ajwain paratha|30|whole wheat flour, grated radish, ajwain, coriander, green chilli|Squeeze excess water from radish, mix with spices, stuff dough and cook flatbreads on a tawa.
Beetroot thepla|30|wheat flour, beetroot, curd, cumin, turmeric, sesame|Knead grated beetroot and spices into flour with curd. Roll thin rounds and toast.
Cabbage besan pancake|20|besan, shredded cabbage, ginger, cumin, coriander, water|Mix to a pourable batter and spread small pancakes on a nonstick pan; cook both sides.
Rice flour spinach chilla|20|rice flour, spinach, curd, onion, cumin, water|Mix batter, fold in chopped spinach and onion, and cook thin pancakes until crisp.
Peanut coconut toast|10|whole grain bread, peanut butter, grated coconut, banana|Toast bread, spread peanut butter and top with banana and coconut.
Avocado cucumber toast|10|whole grain bread, avocado, cucumber, lemon, black pepper|Mash avocado with lemon; spread on toast and top with cucumber and pepper.
Masala chickpea toast|15|whole grain bread, fully cooked chickpeas, tomato, onion, coriander, cumin|Mash chickpeas with chopped vegetables and cumin; spread on toast and warm in a pan.
Mushroom spinach toast|15|whole grain bread, mushrooms, spinach, garlic, pepper|Sauté mushrooms and garlic until cooked, wilt spinach, season and spoon on toast.
Carrot curd sandwich|10|whole grain bread, thick curd, grated carrot, cucumber, pepper|Mix thick curd with carrot and pepper, layer with cucumber and toast if desired.
Masala tofu roti roll|20|roti, tofu, onion, tomato, turmeric, coriander, cumin|Sauté crumbled tofu with vegetables and spices, then roll into warm roti.
Vegetable cheese uttapam|20|dosa batter, carrot, capsicum, onion, vegetarian cheese|Pour thick uttapam, scatter vegetables and cheese, cover and cook until set.
Lauki moong pancake|25|soaked moong dal, bottle gourd, ginger, cumin, coriander|Grind drained dal, fold in grated gourd and cook batter in small pancakes.
Mixed dal idli|30|soaked moong dal, urad dal, rice, ginger, salt|Grind soaked ingredients, ferment as appropriate, then steam batter in moulds until cooked.
Peas and coconut semiya|20|vermicelli, green peas, coconut, mustard seeds, curry leaves|Toast vermicelli, sauté peas with tempering, add water and cook vermicelli until tender; add coconut.
Ragi semiya with vegetables|25|ragi vermicelli, carrot, beans, onion, mustard seeds, lemon|Cook vermicelli according to packet, saute vegetables and tempering, toss together and finish with lemon.
Kodo millet pongal|30|kodo millet, moong dal, ginger, pepper, cumin, cashews|Rinse millet and dal, cook until soft; temper ginger, pepper, cumin and cashews and fold in.
Chickpea flour vegetable dhirde|20|besan, rice flour, onion, dill, cumin, water|Whisk flour and spices into batter with chopped dill and onion; pan-cook thin dhirde.
Coconut banana appam|25|fermented rice batter, coconut milk, ripe banana, cardamom|Blend banana into batter with coconut milk, pour into heated appam pan and cook covered.
Sweet corn and paneer bowl|15|sweet corn, paneer, cucumber, capsicum, lime, coriander|Cook corn; toss with cubed paneer and vegetables, lime and coriander.
`,
Lunch:`
North Karnataka menthe kadubu|45|wheat flour, methi leaves, toor dal, onion, cumin, mustard seeds, asafoetida|Knead flour and methi, shape small dumplings. Cook dal until tender, add spices and simmer dumplings in the dal until cooked.
Jowar bhakri with zunka|35|jowar flour, besan, onion, garlic, mustard seeds, chilli, coriander|Pat hot-water jowar dough into bhakri and cook on tawa. Sauté onions and spices; stir in besan and water until cooked.
Hurali saaru and rice|40|soaked horse gram, tomato, garlic, tamarind, cumin, rice|Cook horse gram thoroughly; grind a portion with tomato and spices, simmer with tamarind and serve with rice.
North Karnataka shenga ennegayi|40|small brinjals, peanuts, sesame, coconut, onion, tamarind, coriander|Grind roasted nuts and spices, stuff slit brinjals and simmer covered with tamarind until tender.
Kadle bele soppina palya|30|chana dal, amaranth leaves, onion, garlic, mustard seeds, coconut|Cook dal until tender; temper spices, sauté greens and mix in dal and coconut.
Hesaru bele huli|30|moong dal, mixed vegetables, tamarind, sambar powder, mustard, coriander|Cook dal and vegetables, simmer with tamarind and spice powder, then temper mustard.
Karnataka alasande kalu saaru|40|soaked black eyed peas, tomato, coconut, curry leaves, coriander, tamarind|Cook peas thoroughly; grind coconut and spices, add tomato and tamarind, simmer and temper.
Thondekayi and chana dal rice|30|rice, ivy gourd, chana dal, mustard seeds, curry leaves, sesame|Cook rice; temper chana dal, sauté thinly sliced ivy gourd until tender, mix with rice and sesame.
Methi vegetable bath|30|rice, methi leaves, carrot, beans, vangi bath powder, peanuts|Cook rice, sauté vegetables and methi with spice powder and peanuts, fold in cooked rice.
Gongura dal rice|35|toor dal, gongura leaves, tomato, garlic, cumin, rice|Cook dal thoroughly; sauté gongura and tomato, mix with dal, temper garlic and cumin and serve with rice.
Beetroot peanut rice|25|rice, beetroot, peanuts, mustard seeds, curry leaves, lemon|Cook rice; sauté grated beetroot in tempering until tender; toss into rice with toasted peanuts and lemon.
Coconut sesame rice|20|cooked rice, grated coconut, sesame, urad dal, curry leaves|Toast sesame and coconut; temper urad dal and curry leaves, then toss with rice.
Tomato millet rice|30|little millet, tomato, onion, peas, coriander, cumin|Cook millet until fluffy; sauté tomato, onion and peas with cumin, combine with millet.
Green masala pulao|30|rice, coriander, mint, peas, beans, ginger, cumin|Blend greens and ginger, sauté vegetables and paste, add rice and water and simmer until rice is cooked.
Carrot cashew pulao|30|rice, carrot, cashew, peas, cardamom, cumin|Toast cashews and spices, add diced carrot, peas, rice and water, cook until tender.
Mexican-style chickpea quinoa|30|quinoa, fully cooked chickpeas, tomato, capsicum, corn, lime|Cook quinoa, sauté capsicum and corn, add chickpeas and tomato and toss with quinoa and lime.
Mediterranean lentil couscous|25|couscous, cooked brown lentils, cucumber, tomato, parsley, lemon|Prepare couscous in hot water; mix with cooked lentils and diced vegetables, finish with lemon.
Lentil vegetable bulgur|30|bulgur, cooked lentils, carrot, onion, spinach, cumin|Cook bulgur; sauté carrot and onion, add lentils and spinach until cooked; fold in bulgur.
Broccoli chickpea millet bowl|30|foxtail millet, broccoli, fully cooked chickpeas, lemon, tahini|Cook millet; steam broccoli, heat chickpeas, assemble and drizzle lemon-tahini dressing.
Sesame tofu soba bowl|25|soba noodles, tofu, cabbage, carrot, sesame, soy sauce|Cook noodles, stir-fry tofu and vegetables, toss with soy sauce and sesame.
Vegetable coconut noodles|25|rice noodles, coconut milk, capsicum, beans, ginger, lime|Cook noodles; simmer chopped vegetables in coconut milk with ginger, toss and finish with lime.
Masala soya pulao|30|soy chunks, rice, peas, tomato, onion, garam masala|Rehydrate and boil soy chunks as directed, sauté spices and vegetables, add rice and water, cook through.
Chana and pumpkin pulao|35|rice, fully cooked chickpeas, pumpkin, cumin, coriander, cardamom|Sauté spices and pumpkin, add rice and water; fold in chickpeas and cook until rice and pumpkin are tender.
Paneer capsicum frankie|25|roti, paneer, capsicum, onion, tomato, cumin, coriander|Sauté capsicum, onion, tomato and paneer with spices; fill and roll warm rotis.
Chickpea spinach roti roll|20|roti, fully cooked chickpeas, spinach, onion, cumin, lemon|Sauté spinach and onion, mash in cooked chickpeas with spices; roll in roti with lemon.
Mushroom masala bhakri plate|35|jowar flour, mushroom, onion, tomato, coriander, ginger|Cook jowar bhakri, sauté onion and tomato with ginger, add mushrooms and cook until tender.
Aloo methi dal plate|30|potato, methi leaves, cooked toor dal, cumin, garlic, roti|Sauté diced potato until tender with cumin, add methi until cooked; serve with dal and roti.
Karela peanut palya|30|bitter gourd, onion, peanut powder, tamarind, turmeric, mustard|Sauté sliced bitter gourd with tempering until tender, add tamarind and peanut powder.
Raw banana masala curry|35|raw banana, coconut, onion, tomato, coriander, turmeric|Peel and boil banana pieces until tender; simmer in onion, tomato and coconut spice gravy.
Drumstick potato curry|35|drumsticks, potato, onion, tomato, coconut, mustard|Cook vegetables until soft, simmer with tomato and coconut, temper mustard.
Green peas coconut kurma|30|peas, potato, carrot, coconut, cashews, fennel|Cook vegetables until tender; grind coconut, cashews and fennel, add and simmer.
Methi matar malai|30|methi leaves, peas, milk, cashews, onion, cumin|Soften onion and grind with cashews; simmer with peas and methi until cooked, add milk and warm gently.
Kashmiri dum aloo style|40|small potatoes, curd, fennel, ginger, Kashmiri chilli, cumin|Boil potatoes; whisk curd with spices, cook gently while stirring, add potatoes and simmer.
Punjabi kadhi with rice|40|besan, curd, fenugreek seeds, mustard seeds, turmeric, cooked rice|Whisk besan, curd and water, simmer while stirring until cooked; temper spices and serve over rice.
Mushroom pepper rice|25|cooked rice, mushrooms, capsicum, garlic, pepper, spring onion|Sauté mushrooms until cooked, add capsicum, garlic and pepper; stir in rice and heat.
Garlic moong dal tadka|30|moong dal, tomatoes, garlic, cumin, turmeric, coriander|Cook dal until soft; temper garlic and cumin, add tomatoes until softened and fold into dal.
Spinach corn pulao|30|rice, spinach, corn, onion, cumin, ginger|Sauté onion, ginger, spinach and corn, add rice and water and cook until tender.
Lobia masala roti bowl|35|cooked black eyed peas, tomato, onion, ginger, cumin, roti|Sauté onion and ginger, simmer tomatoes and spices, add cooked peas and serve with roti.
Carrot moong pulao|35|rice, moong dal, carrots, peas, cumin, cinnamon|Cook rice and dal together with sautéed vegetables and whole spices until tender.
Chettinad vegetable kurma|35|mixed vegetables, coconut, fennel, coriander, curry leaves, onion, tomato|Sauté onion and tomato, add vegetables and water, cook until tender; stir in ground coconut and spices.
`,
Dinner:`
Ash gourd moong soup|30|ash gourd, moong dal, ginger, cumin, pepper, coriander|Cook chopped gourd and dal until soft, blend to desired texture, temper cumin and ginger.
Carrot ginger lentil soup|30|carrot, red lentils, ginger, onion, cumin, lemon|Simmer carrot, lentils, onion and ginger until tender; blend and finish with lemon.
Mushroom barley soup|40|barley, mushroom, carrot, onion, thyme, black pepper|Simmer barley and vegetables until tender, add mushrooms and cook through with thyme and pepper.
Spinach white bean soup|25|fully cooked white beans, spinach, tomato, onion, garlic, pepper|Sauté onion and garlic; simmer tomatoes and beans, add spinach until cooked.
Sweet corn ginger soup|20|sweet corn, carrot, ginger, spring onion, cornflour|Simmer corn and carrot with ginger, thicken lightly with dissolved cornflour and finish with spring onion.
Tomato basil chickpea soup|25|tomatoes, cooked chickpeas, basil, onion, garlic, black pepper|Simmer tomato and onion until soft, add chickpeas and basil; blend a portion for texture.
Pumpkin millet soup|35|pumpkin, little millet, onion, ginger, coconut milk|Cook millet and diced pumpkin until tender; blend pumpkin, stir in millet and coconut milk and warm.
Beetroot and lentil stew|35|beetroot, brown lentils, carrot, onion, cumin, lemon|Cook lentils thoroughly and simmer with diced beetroot and vegetables; finish with lemon.
Green pea mint soup|20|peas, onion, mint, milk, pepper|Simmer peas and onion until tender; blend with mint, add milk and rewarm gently.
Cauliflower chickpea tray bake|35|cauliflower, cooked chickpeas, capsicum, cumin, paprika, lemon|Toss cauliflower and capsicum with oil and spices, roast until tender, add chickpeas to heat and finish with lemon.
Paneer and vegetable skewers|30|paneer, capsicum, onion, curd, ginger, garam masala|Coat cubes in spiced curd, thread onto skewers and grill or pan-cook until vegetables are tender.
Sesame tofu and broccoli|20|tofu, broccoli, ginger, garlic, sesame, soy sauce|Pan-sear tofu, steam broccoli, stir-fry together with ginger, garlic and soy sauce; sprinkle sesame.
Tofu capsicum masala|25|tofu, capsicum, onion, tomato, cumin, turmeric|Sauté onion and tomato with spices, add capsicum until tender and tofu until heated.
Paneer lababdar style|35|paneer, tomato, onion, cashew, cumin, coriander|Simmer tomato, onion and cashews, blend to a gravy, add spices and paneer and simmer.
Mushroom methi curry|30|mushrooms, methi, onion, tomato, garlic, cumin|Sauté onion, garlic, tomato and spices, cook mushrooms thoroughly and fold in methi.
Corn palak curry|25|sweet corn, spinach, onion, tomato, ginger, cumin|Blanch spinach and blend; cook onion, tomato, ginger and corn, add spinach puree and simmer.
Tinda tomato sabzi|25|round gourd, tomatoes, onion, cumin, turmeric, coriander|Sauté onion and cumin, add diced gourd, tomato and spices; cover until tender.
Chow chow coconut palya|25|chayote, coconut, mustard seeds, urad dal, curry leaves|Temper mustard and urad dal, add chopped chayote and cook until tender; stir in coconut.
Knol khol moong dal|30|kohlrabi, moong dal, tomato, ginger, cumin|Cook dal and peeled kohlrabi pieces until tender; temper ginger and cumin and finish with tomato.
Methi carrot palya|25|carrot, methi leaves, peanuts, mustard seeds, chilli|Temper mustard, sauté carrots until tender, cook methi with carrots and add crushed peanuts.
Dill potato palya|25|potatoes, dill leaves, onion, mustard, turmeric|Boil potatoes, sauté onion and tempering, add potato and chopped dill until cooked.
Raw papaya coconut curry|35|raw papaya, coconut, turmeric, cumin, curry leaves|Peel and simmer papaya until tender; blend coconut and cumin, stir in and temper curry leaves.
Ridge gourd peanut curry|25|ridge gourd, peanuts, tomato, onion, mustard seeds|Sauté onion and tomato, add chopped gourd and simmer until tender, stir in crushed peanuts.
Broad bean tomato palya|30|broad beans, tomato, onion, cumin, coconut|Cook beans until tender, sauté onion, tomato and cumin, fold in beans and coconut.
Kohlrabi and carrot stir fry|25|kohlrabi, carrot, ginger, mustard seeds, curry leaves|Peel and cut kohlrabi, sauté with carrot and tempering until tender.
Tomato moong khichdi|30|rice, moong dal, tomatoes, ginger, cumin, coriander|Rinse rice and dal, sauté ginger and tomato with cumin, add water and cook until soft.
Bajra moong khichdi|40|pearl millet, moong dal, carrot, cumin, ginger|Soak millet as needed; cook millet, dal and carrot until soft, temper cumin and ginger.
Vegetable daliya khichdi|30|broken wheat, moong dal, peas, carrot, tomato, turmeric|Toast broken wheat, add rinsed dal, vegetables and water and cook until tender.
Lentil spinach pasta|30|whole wheat pasta, cooked lentils, spinach, tomato, garlic|Cook pasta; simmer tomato and garlic, add lentils and spinach, toss with pasta.
Pesto pea pasta|25|pasta, peas, basil, walnuts, garlic, vegetarian cheese|Cook pasta and peas, blend basil and walnuts with garlic, toss with pasta and cheese.
Vegetarian mushroom risotto|35|arborio rice, mushrooms, onion, vegetable stock, vegetarian cheese|Sauté onion and mushrooms, stir in rice and add hot stock gradually until tender, finish with cheese.
Tomato olive couscous|20|couscous, tomato, black olives, chickpeas, parsley|Prepare couscous; sauté tomatoes, heat cooked chickpeas and mix with couscous, olives and parsley.
Spinach corn tortilla quesadilla|20|whole wheat tortillas, spinach, corn, vegetarian cheese, pepper|Sauté spinach and corn, fill tortillas with vegetables and cheese, cook both sides until cheese melts.
Paneer vegetable baked potato|35|potato, paneer, capsicum, curd, cumin|Bake or microwave potato until tender, sauté paneer and capsicum, split potato and fill with topping and curd.
Vegetable and white bean wrap|20|roti, fully cooked white beans, carrot, cucumber, tomato, lime|Mash warm beans with lime, layer with chopped vegetables and wrap in roti.
Cauliflower pea kheema style|30|cauliflower, peas, onion, tomato, ginger, coriander, garam masala|Grate cauliflower; sauté onion and tomato with spices, add cauliflower and peas and cook through.
Matar masala and jowar rotti|35|peas, tomato, onion, ginger, cumin, jowar flour|Cook peas in spiced tomato-onion gravy; pat jowar dough into rotti and cook on tawa.
Vegetable oat handvo|35|rolled oats, curd, grated carrot, bottle gourd, sesame, fruit salt|Mix oats and curd with vegetables, rest, stir in fruit salt and cook covered in a pan until set.
Cabbage tofu fried rice|25|cooked rice, cabbage, tofu, carrot, garlic, soy sauce|Sear tofu, sauté cabbage and carrot, toss with rice and soy sauce and heat thoroughly.
Thai-inspired chickpea coconut curry|30|fully cooked chickpeas, coconut milk, capsicum, ginger, lime, basil|Simmer vegetables and chickpeas with coconut milk and ginger, finish with lime and basil.
`,
Snack:`
Ragi vegetable crackers|30|ragi flour, wheat flour, sesame, cumin, carrot, oil|Knead a firm dough, roll thin, cut and bake until crisp.
Baked masala chickpeas|30|fully cooked chickpeas, cumin, paprika, turmeric, oil|Pat cooked chickpeas dry, toss with spices and bake until crisp.
Cucumber peanut kosambari|15|cucumber, roasted peanuts, coconut, coriander, lemon|Dice cucumber, crush peanuts and toss together with coconut, coriander and lemon.
Spiced edamame bowl|15|edamame, sesame, pepper, lemon|Boil edamame according to packet, drain, sprinkle sesame, pepper and lemon.
Curd and pomegranate cup|10|plain curd, pomegranate, pistachios, cardamom|Spoon curd into a bowl and top with pomegranate, chopped pistachios and cardamom.
Orange walnut salad|10|orange, walnuts, cucumber, mint|Peel and segment orange, toss with cucumber, walnuts and mint.
Pear paneer bites|10|pear, paneer, black pepper, lemon|Cut pear and paneer into small pieces, toss with pepper and lemon.
Cinnamon roasted sweet potato wedges|25|sweet potato, cinnamon, cumin, oil|Cut wedges, toss with spices and bake until tender.
Masala corn patties|25|corn, boiled potato, besan, coriander, cumin|Mash potato and corn, bind with besan, shape and cook patties both sides.
Spinach besan dhokla|25|besan, curd, spinach, ginger, fruit salt, mustard seeds|Mix besan, curd and spinach, add fruit salt and steam, temper mustard on top.
Baked mathri-style bites|30|wheat flour, ajwain, sesame, oil, water|Make firm dough, roll and cut rounds, prick and bake until crisp.
Chana dal sundal|25|soaked chana dal, coconut, mustard seeds, curry leaves|Cook chana dal thoroughly but keep shape, drain, temper and top with coconut.
Rajma cucumber chaat|15|fully cooked kidney beans, cucumber, tomato, lime, cumin|Toss cooked beans with diced vegetables, lime and roasted cumin.
Baked paneer fingers|25|paneer, curd, breadcrumbs, paprika, cumin|Coat paneer fingers in spiced curd and breadcrumbs; bake until golden.
Vegetable hummus pinwheels|15|roti, hummus, carrot, spinach, cucumber|Spread hummus on roti, add shredded vegetables, roll tightly and slice.
Peanut banana sandwich|10|whole grain bread, peanut butter, banana|Spread peanut butter, add banana and toast lightly.
Coconut date oat balls|15|dates, rolled oats, coconut, cardamom|Blend soft dates, oats and coconut, form small balls and chill.
Masala rice cakes|20|cooked rice, besan, onion, coriander, cumin|Mash rice with besan, spices and onion; shape small patties and cook both sides.
Pear cinnamon yogurt dip|10|pear, plain yogurt, cinnamon, almonds|Slice pear, mix yogurt with cinnamon and serve with chopped almonds.
Savory cucumber corn cups|15|cucumber, cooked corn, thick curd, coriander, pepper|Hollow thick cucumber slices, fill with corn-curd mixture and season.
`,
Other:`
Karnataka onion tomato gojju|25|onion, tomato, tamarind, jaggery, mustard seeds, curry leaves|Sauté onion and tomato in tempering, simmer with tamarind and a little jaggery.
Capsicum peanut chutney|20|capsicum, roasted peanuts, tamarind, cumin, garlic|Sauté capsicum until tender, blend with peanuts, tamarind and cumin.
Ridge gourd peel chutney|20|washed ridge gourd peel, coconut, urad dal, tamarind, mustard|Cook chopped peel until tender, toast urad dal, blend with coconut and tamarind and temper.
Carrot coconut pachadi|15|grated carrot, curd, coconut, mustard seeds, cumin|Mix carrot and coconut with curd, temper mustard and cumin and fold in.
Pomegranate mint raita|10|pomegranate, plain curd, mint, roasted cumin|Whisk curd, stir in pomegranate, mint and cumin.
Ginger lime buttermilk|10|plain curd, water, ginger, lime, cumin|Whisk curd with water, add grated ginger, lime and roasted cumin.
Coconut coriander rasam|25|tomato, coconut, cumin, pepper, coriander, tamarind|Simmer tomato and tamarind, grind coconut and spices, add and bring to a gentle boil.
Sesame garlic podi|15|sesame, urad dal, chana dal, garlic, dried chilli|Dry-roast dals, sesame and chilli separately, cool, grind with toasted garlic.
Apple cucumber salad|10|apple, cucumber, lemon, mint, pepper|Dice apple and cucumber, toss with lemon, mint and pepper.
Roasted beetroot yogurt dip|30|beetroot, curd, roasted cumin, mint, lemon|Roast or steam beetroot until tender, blend with curd, cumin, mint and lemon.
`};
export const MORE_RECIPES=Object.entries(groups).flatMap(([slot,lines])=>lines.trim().split('\n').map(line=>{
 const [title,minutes,ingredients,method]=line.split('|');
 return {id:'collection-'+title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/-$/,''),slot,title,minutes:Number(minutes),ingredients,method,serve:'Serve as part of a varied meal, adjusting portions and seasoning to preference.',source:'Life OS cookbook'};
}));
