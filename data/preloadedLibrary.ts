import { ModelPaper, StudyPlan, Question } from '../types';

export interface PreloadedNoteDeck {
  id: string;
  classLabel: string;
  subject: string;
  topicEn: string;
  topicHi: string;
  title: string;
  titleHi: string;
  summary: string;
  summaryHi: string;
  keyTerms: { term: string; definition: string }[];
  keyTermsHi: { term: string; definition: string }[];
  bulletPoints: string[];
  bulletPointsHi: string[];
  examTips: string;
  examTipsHi: string;
}

export interface PreloadedFlashcardDeck {
  id: string;
  classLabel: string;
  subject: string;
  titleEn: string;
  titleHi: string;
  cards: { front: string; back: string }[];
  cardsHi: { front: string; back: string }[];
}

export interface OfflineReferenceAsset {
  id: string;
  titleEn: string;
  titleHi: string;
  subtitleEn: string;
  subtitleHi: string;
  tag: string;
  fileUrl: string;
}

export const OFFLINE_REFERENCE_ASSETS: OfflineReferenceAsset[] = [
  {
    id: 'physics-formulas',
    titleEn: 'NCERT Physics & Electricity Formula Sheet',
    titleHi: 'NCERT भौतिकी एवं विद्युत सूत्र शीट',
    subtitleEn: 'Optics, Ohm’s Law, Kinematics, Electrostatics & Units — 100% offline',
    subtitleHi: 'प्रकाशिकी, ओम का नियम, गति के समीकरण व स्थिरवैद्युत — बिना इंटरनेट उपलब्ध',
    tag: 'Class 9–12 · Physics',
    fileUrl: '/offline-formulas.svg',
  },
  {
    id: 'chemistry-periodic',
    titleEn: 'Periodic Trends & Organic Reactions Poster',
    titleHi: 'आवर्त सारणी नियम एवं कार्बनिक अभिक्रिया शीट',
    subtitleEn: 'Ionization energy, electronegativity, IUPAC & Board named reactions',
    subtitleHi: 'आयनन ऊर्जा, विद्युत ऋणात्मकता व बोर्ड की प्रमुख अभिक्रियाएं',
    tag: 'Class 10–12 · Chemistry',
    fileUrl: '/offline-periodic-trends.svg',
  },
  {
    id: 'maths-trig-calc',
    titleEn: 'Trigonometry, Quadratics & Calculus Cheat Sheet',
    titleHi: 'त्रिकोणमिति, द्विघात और कलन (Calculus) सूत्र शीट',
    subtitleEn: 'Exact standard angle table, identities, derivatives & integrals',
    subtitleHi: 'मानक कोण सारणी, सर्वसमिकाएं, अवकलन व समाकलन के सभी सूत्र',
    tag: 'Class 10–12 · Maths',
    fileUrl: '/offline-trig-calculus.svg',
  },
  {
    id: 'biology-ncert',
    titleEn: 'NCERT Biology Processes & Genetics Map',
    titleHi: 'NCERT जीव विज्ञान मुख्य प्रक्रियाएं एवं आनुवंशिकी',
    subtitleEn: 'Photosynthesis, Respiration, Mendel’s Laws & Human Systems',
    subtitleHi: 'प्रकाश संश्लेषण, श्वसन, मेंडल के नियम व मानव तंत्र त्वरित रिवीज़न',
    tag: 'Class 10–12 · NEET Bio',
    fileUrl: '/offline-biology-diagrams.svg',
  },
];

export const PRELOADED_MODEL_PAPERS: ModelPaper[] = [
  {
    id: 'pre-up-10-science',
    title: 'UP Board Class 10 — Science (विज्ञान) Preloaded Model Paper',
    subject: 'Science',
    level: 'Class 10',
    board: 'UP Board',
    totalMarks: 70,
    durationMinutes: 180,
    sections: [
      {
        title: 'Section A — Objective MCQs (खण्ड अ — बहुविकल्पीय प्रश्न · 1 Mark Each)',
        questions: [
          {
            id: 'up10s-1',
            type: 'MCQ',
            marks: 1,
            question:
              'अवतल दर्पण की फोकस दूरी $f = -15\\text{ cm}$ है। यदि वस्तु $30\\text{ cm}$ पर रखी जाए, तो प्रतिबिंब कहाँ बनेगा? / For a concave mirror with $f = -15\\text{ cm}$, an object at $u = -30\\text{ cm}$ forms an image at:',
            options: [
              '$-30\\text{ cm}$ (वक्रता केंद्र पर / At C, real & inverted)',
              '$-15\\text{ cm}$ (फोकस पर / At F)',
              '$+30\\text{ cm}$ (दर्पण के पीछे / Behind mirror)',
              'अनंत पर / At infinity',
            ],
            answerKey: '$-30\\text{ cm}$ (वक्रता केंद्र पर / At C, real & inverted)',
          },
          {
            id: 'up10s-2',
            type: 'MCQ',
            marks: 1,
            question:
              'निम्नलिखित में से कौन-सी रासायनिक अभिक्रिया विस्थापन अभिक्रिया (Displacement Reaction) है? / Which reaction is a displacement reaction?',
            options: [
              '$\\text{Fe} + \\text{CuSO}_4 \\rightarrow \\text{FeSO}_4 + \\text{Cu}$',
              '$\\text{CaCO}_3 \\xrightarrow{\\Delta} \\text{CaO} + \\text{CO}_2$',
              '$2\\text{H}_2 + \\text{O}_2 \\rightarrow 2\\text{H}_2\\text{O}$',
              '$\\text{NaOH} + \\text{HCl} \\rightarrow \\text{NaCl} + \\text{H}_2\\text{O}$',
            ],
            answerKey: '$\\text{Fe} + \\text{CuSO}_4 \\rightarrow \\text{FeSO}_4 + \\text{Cu}$',
          },
          {
            id: 'up10s-3',
            type: 'MCQ',
            marks: 1,
            question:
              'विद्युत शक्ति (Electric Power) का सही सूत्र कौन-सा है? / Which formula correctly represents electric power $P$?',
            options: ['$P = V \\cdot I$', '$P = I^2 / R$', '$P = V / R$', '$P = V^2 \\cdot R$'],
            answerKey: '$P = V \\cdot I$',
          },
          {
            id: 'up10s-4',
            type: 'MCQ',
            marks: 1,
            question:
              'मानव हृदय में ऑक्सीजन युक्त रक्त (Oxygenated blood) किस कक्ष में सबसे पहले आता है? / Which heart chamber first receives oxygenated blood from the lungs?',
            options: [
              'बायाँ अलिंद (Left Atrium)',
              'दायाँ अलिंद (Right Atrium)',
              'दायाँ निलय (Right Ventricle)',
              'बायाँ निलय (Left Ventricle)',
            ],
            answerKey: 'बायाँ अलिंद (Left Atrium)',
          },
          {
            id: 'up10s-5',
            type: 'MCQ',
            marks: 1,
            question:
              'शुद्ध जल का $\\text{pH}$ मान $25^\\circ\\text{C}$ पर कितना होता है? / What is the pH of pure neutral water at $25^\\circ\\text{C}$?',
            options: ['$7$', '$0$', '$14$', '$5.5$'],
            answerKey: '$7$',
          },
        ],
      },
      {
        title: 'Section B — Short Answer (खण्ड ब — लघु उत्तरीय प्रश्न · 4 Marks Each)',
        questions: [
          {
            id: 'up10s-6',
            type: 'Short',
            marks: 4,
            question:
              'ओम का नियम (Ohm’s Law) लिखिए तथा श्रेणीक्रम (Series) और समांतरक्रम (Parallel) में जुड़े $2\\,\\Omega$, $3\\,\\Omega$ व $6\\,\\Omega$ प्रतिरोधों का तुल्य प्रतिरोध ज्ञात कीजिए।',
            answerKey:
              '$V = IR$ at constant temperature. Series: $R_s = 2 + 3 + 6 = 11\\,\\Omega$. Parallel: $\\frac{1}{R_p} = \\frac{1}{2}+\\frac{1}{3}+\\frac{1}{6} = 1 \\Rightarrow R_p = 1\\,\\Omega$.',
          },
          {
            id: 'up10s-7',
            type: 'Short',
            marks: 4,
            question:
              'विरंजक चूर्ण (Bleaching Powder — $\\text{CaOCl}_2$) बनाने की रासायनिक समीकरण लिखिए और इसके दो प्रमुख उपयोग बताइए।',
            answerKey:
              '$\\text{Ca(OH)}_2 + \\text{Cl}_2 \\rightarrow \\text{CaOCl}_2 + \\text{H}_2\\text{O}$. Uses: Disinfecting drinking water & bleaching cotton/linen in textile industry.',
          },
          {
            id: 'up10s-8',
            type: 'Short',
            marks: 4,
            question:
              'प्रकाश संश्लेषण (Photosynthesis) की संतुलित समीकरण लिखिए तथा रंध्रों (Stomata) के दो कार्य स्पष्ट कीजिए।',
            answerKey:
              '$6\\text{CO}_2 + 12\\text{H}_2\\text{O} \\xrightarrow{\\text{Sunlight, Chlorophyll}} \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2 + 6\\text{H}_2\\text{O}$. Stomata regulate gas exchange ($\\text{CO}_2/\\text{O}_2$) and transpiration.',
          },
        ],
      },
      {
        title: 'Section C — Long Answer (खण्ड स — विस्तृत उत्तरीय प्रश्न · 6 Marks Each)',
        questions: [
          {
            id: 'up10s-9',
            type: 'Long',
            marks: 6,
            question:
              'मानव नेत्र में निकट दृष्टि दोष (Myopia) तथा दूर दृष्टि दोष (Hypermetropia) के कारण और निवारण (लेंस सहित) समझाइए। एक निकट दृष्टि दोष वाले व्यक्ति का दूर बिंदु $80\\text{ cm}$ है; अनंत की वस्तु देखने के लिए आवश्यक लेंस की क्षमता ज्ञात कीजिए।',
            answerKey:
              'Myopia corrected by concave lens; Hypermetropia by convex lens. Given $v = -80\\text{ cm}, u = -\\infty \\Rightarrow f = -80\\text{ cm} = -0.8\\text{ m} \\Rightarrow P = \\frac{1}{-0.8} = -1.25\\text{ D}$.',
          },
          {
            id: 'up10s-10',
            type: 'Long',
            marks: 6,
            question:
              'मेंडल के आनुवंशिकता के तीनों नियमों का संक्षेप में वर्णन कीजिए तथा एकसंकर संकरण (Monohybrid Cross) का $F_2$ फीनोटाइप ($3:1$) व जीनोटाइप ($1:2:1$) अनुपात समझाइए।',
            answerKey:
              'Law of Dominance, Law of Segregation, Law of Independent Assortment. Crossing $TT \\times tt$ gives $F_1 = Tt$; selfing $F_1$ yields $TT : Tt : tt = 1:2:1$ (Phenotype Tall:Dwarf $= 3:1$).',
          },
        ],
      },
    ],
  },
  {
    id: 'pre-cbse-10-maths',
    title: 'CBSE Class 10 — Mathematics Standard Preloaded Model Paper',
    subject: 'Mathematics',
    level: 'Class 10',
    board: 'CBSE',
    totalMarks: 80,
    durationMinutes: 180,
    sections: [
      {
        title: 'Section A — Multiple Choice Questions (1 Mark Each)',
        questions: [
          {
            id: 'cb10m-1',
            type: 'MCQ',
            marks: 1,
            question: 'If $\\text{HCF}(306, 657) = 9$, then $\\text{LCM}(306, 657)$ equals:',
            options: ['$22338$', '$22388$', '$23338$', '$21338$'],
            answerKey: '$22338$',
          },
          {
            id: 'cb10m-2',
            type: 'MCQ',
            marks: 1,
            question:
              'The roots of the quadratic equation $2x^2 - 4x + 3 = 0$ are:',
            options: [
              'No real roots ($D < 0$)',
              'Two distinct real roots',
              'Two equal real roots',
              'Rational and unequal',
            ],
            answerKey: 'No real roots ($D < 0$)',
          },
          {
            id: 'cb10m-3',
            type: 'MCQ',
            marks: 1,
            question:
              'What is the value of $\\sin^2 30^\\circ + \\cos^2 30^\\circ + \\tan^2 45^\\circ$?',
            options: ['$2$', '$1$', '$3/2$', '$5/4$'],
            answerKey: '$2$',
          },
          {
            id: 'cb10m-4',
            type: 'MCQ',
            marks: 1,
            question:
              'The distance between points $A(2, 3)$ and $B(4, 1)$ is:',
            options: ['$2\\sqrt{2}$', '$\\sqrt{2}$', '$4$', '$2$'],
            answerKey: '$2\\sqrt{2}$',
          },
        ],
      },
      {
        title: 'Section B — Short & Analytical Problems (3 Marks Each)',
        questions: [
          {
            id: 'cb10m-5',
            type: 'Short',
            marks: 3,
            question:
              'Prove that $\\sqrt{3}$ is an irrational number using proof by contradiction.',
            answerKey:
              'Assume $\\sqrt{3} = p/q$ (coprime integers). Then $3q^2 = p^2 \\Rightarrow 3|p$ and $3|q$, contradicting coprimality.',
          },
          {
            id: 'cb10m-6',
            type: 'Short',
            marks: 3,
            question:
              'Find the sum of the first 22 terms of the A.P. $8, 3, -2, \\dots$',
            answerKey:
              '$a = 8, d = -5, n = 22 \\Rightarrow S_{22} = \\frac{22}{2}[16 + 21(-5)] = 11(16 - 105) = -979$.',
          },
        ],
      },
      {
        title: 'Section C — Long Answer & Case Study (5 Marks Each)',
        questions: [
          {
            id: 'cb10m-7',
            type: 'Long',
            marks: 5,
            question:
              'From the top of a $7\\text{ m}$ high building, the angle of elevation of the top of a cable tower is $60^\\circ$ and the angle of depression of its foot is $45^\\circ$. Determine the total height of the tower.',
            answerKey:
              'Horizontal distance $x = 7 / \\tan 45^\\circ = 7\\text{ m}$. Upper height $h = 7\\tan 60^\\circ = 7\\sqrt{3}\\text{ m}$. Total height $= 7(\\sqrt{3} + 1)\\text{ m}$.',
          },
          {
            id: 'cb10m-8',
            type: 'Long',
            marks: 5,
            question:
              'Prove the Basic Proportionality Theorem (Thales Theorem): If a line is drawn parallel to one side of a triangle to intersect the other two sides in distinct points, the other two sides are divided in the same ratio.',
            answerKey:
              'Using equal area triangles $\\triangle BDE$ and $\\triangle CDE$ on the same base $DE$ between parallels $DE \\parallel BC$, prove $\\frac{AD}{DB} = \\frac{AE}{EC}$.',
          },
        ],
      },
    ],
  },
  {
    id: 'pre-up-12-physics',
    title: 'UP Board Class 12 — Physics (भौतिक विज्ञान) Preloaded Model Paper',
    subject: 'Physics',
    level: 'Class 12',
    board: 'UP Board',
    totalMarks: 70,
    durationMinutes: 180,
    sections: [
      {
        title: 'Section A — Objective MCQs (1 Mark Each)',
        questions: [
          {
            id: 'up12p-1',
            type: 'MCQ',
            marks: 1,
            question:
              'वैद्युत क्षेत्र की तीव्रता (Electric Field Intensity) का SI मात्रक क्या है? / SI unit of electric field intensity is:',
            options: ['$\\text{N/C}$ या $\\text{V/m}$', '$\\text{N}\\cdot\\text{C}$', '$\\text{J/C}$', '$\\text{C/m}^2$'],
            answerKey: '$\\text{N/C}$ या $\\text{V/m}$',
          },
          {
            id: 'up12p-2',
            type: 'MCQ',
            marks: 1,
            question:
              'किसी प्रत्यावर्ती धारा परिपथ में $V = 200\\sin(100\\pi t)$ वोल्ट है। स्रोत की आवृत्ति क्या होगी? / For $V = 200\\sin(100\\pi t)$, the AC frequency is:',
            options: ['$50\\text{ Hz}$', '$100\\text{ Hz}$', '$200\\text{ Hz}$', '$25\\text{ Hz}$'],
            answerKey: '$50\\text{ Hz}$',
          },
          {
            id: 'up12p-3',
            type: 'MCQ',
            marks: 1,
            question:
              'प्रकाश-विद्युत प्रभाव (Photoelectric Effect) में उत्सर्जित इलेक्ट्रॉनों की अधिकतम गतिज ऊर्जा किस पर निर्भर करती है?',
            options: [
              'आपतित प्रकाश की आवृत्ति पर (Frequency of incident light)',
              'केवल प्रकाश की तीव्रता पर (Intensity only)',
              'केवल समय पर (Time only)',
              'धातु के द्रव्यमान पर',
            ],
            answerKey: 'आपतित प्रकाश की आवृत्ति पर (Frequency of incident light)',
          },
        ],
      },
      {
        title: 'Section B — Derivations & Numericals (3–5 Marks)',
        questions: [
          {
            id: 'up12p-4',
            type: 'Short',
            marks: 3,
            question:
              'गॉस की प्रमेय (Gauss’s Law) लिखिए तथा इसकी सहायता से अनंत लंबाई के एकसमान आवेशित सीधे तार के निकट वैद्युत क्षेत्र की तीव्रता $E = \\frac{\\lambda}{2\\pi\\varepsilon_0 r}$ का निगमन कीजिए।',
            answerKey:
              '$\\oint \\vec{E}\\cdot d\\vec{A} = \\frac{q_{in}}{\\varepsilon_0}$. Cylindrical Gaussian surface of radius $r$, length $l$ gives $E(2\\pi r l) = \\frac{\\lambda l}{\\varepsilon_0} \\Rightarrow E = \\frac{\\lambda}{2\\pi\\varepsilon_0 r}$.',
          },
          {
            id: 'up12p-5',
            type: 'Long',
            marks: 5,
            question:
              'लेंस मेकर सूत्र $\\frac{1}{f} = (n - 1)\\left(\\frac{1}{R_1} - \\frac{1}{R_2}\\right)$ का निगमन कीजिए तथा एक उत्तल लेंस ($n = 1.5$, $R_1 = +20\\text{ cm}$, $R_2 = -20\\text{ cm}$) की फोकस दूरी ज्ञात कीजिए।',
            answerKey:
              'Apply refraction formula at both spherical surfaces and add. Numerical: $\\frac{1}{f} = (1.5 - 1)(\\frac{1}{20} + \\frac{1}{20}) = 0.5 \\times \\frac{1}{10} = \\frac{1}{20} \\Rightarrow f = +20\\text{ cm}$.',
          },
        ],
      },
    ],
  },
  {
    id: 'pre-neet-ug-mock',
    title: 'NEET UG — High-Yield NCERT Mock Paper (Bio + Chem + Physics)',
    subject: 'NEET Full Syllabus (PCB)',
    level: 'NEET UG',
    board: 'NTA NEET Pattern',
    totalMarks: 720,
    durationMinutes: 180,
    sections: [
      {
        title: 'Part I — Biology (NCERT Botany & Zoology · +4 / -1)',
        questions: [
          {
            id: 'neet-1',
            type: 'MCQ',
            marks: 4,
            question:
              'In the Hatch and Slack ($C_4$) pathway, the primary $\\text{CO}_2$ acceptor in mesophyll cells is:',
            options: [
              'Phosphoenolpyruvate (PEP)',
              'Ribulose-1,5-bisphosphate (RuBP)',
              'Oxaloacetic acid (OAA)',
              '3-Phosphoglyceric acid (3-PGA)',
            ],
            answerKey: 'Phosphoenolpyruvate (PEP)',
          },
          {
            id: 'neet-2',
            type: 'MCQ',
            marks: 4,
            question:
              'During meiosis I, crossing over between non-sister chromatids of homologous chromosomes occurs at which substage of Prophase I?',
            options: ['Pachytene', 'Zygotene', 'Diplotene', 'Leptotene'],
            answerKey: 'Pachytene',
          },
          {
            id: 'neet-3',
            type: 'MCQ',
            marks: 4,
            question:
              'Which enzyme is used to join DNA fragments during recombinant DNA technology?',
            options: ['DNA Ligase', 'Restriction Endonuclease', 'DNA Polymerase III', 'Helicase'],
            answerKey: 'DNA Ligase',
          },
        ],
      },
      {
        title: 'Part II — Physics & Chemistry (NTA NEET Level · +4 / -1)',
        questions: [
          {
            id: 'neet-4',
            type: 'MCQ',
            marks: 4,
            question:
              'A radioactive sample has a half-life of $20\\text{ minutes}$. What fraction of the sample remains undecayed after $60\\text{ minutes}$?',
            options: ['$1/8$', '$1/4$', '$1/6$', '$1/16$'],
            answerKey: '$1/8$',
          },
          {
            id: 'neet-5',
            type: 'MCQ',
            marks: 4,
            question:
              'Which of the following hydrides has the highest boiling point due to extensive intermolecular hydrogen bonding?',
            options: ['$\\text{H}_2\\text{O}$', '$\\text{H}_2\\text{S}$', '$\\text{H}_2\\text{Se}$', '$\\text{H}_2\\text{Te}$'],
            answerKey: '$\\text{H}_2\\text{O}$',
          },
          {
            id: 'neet-6',
            type: 'MCQ',
            marks: 4,
            question:
              'The dimensional formula of Planck’s constant $h$ is identical to that of:',
            options: ['Angular Momentum', 'Linear Momentum', 'Torque', 'Force'],
            answerKey: 'Angular Momentum',
          },
        ],
      },
    ],
  },
  {
    id: 'pre-jee-main-mock',
    title: 'JEE Main — Physics, Chemistry & Maths Foundation Mock',
    subject: 'JEE Full Syllabus (PCM)',
    level: 'JEE Main',
    board: 'NTA JEE Main Pattern',
    totalMarks: 300,
    durationMinutes: 180,
    sections: [
      {
        title: 'Section A — Single Choice Questions (+4 / -1)',
        questions: [
          {
            id: 'jee-1',
            type: 'MCQ',
            marks: 4,
            question:
              'A projectile is thrown at angle $\\theta$ with horizontal such that its maximum height equals its horizontal range. Then $\\tan\\theta$ equals:',
            options: ['$4$', '$2$', '$1$', '$1/4$'],
            answerKey: '$4$',
          },
          {
            id: 'jee-2',
            type: 'MCQ',
            marks: 4,
            question:
              'The value of the definite integral $\\int_0^{\\pi/2} \\frac{\\sin x}{\\sin x + \\cos x}\\,dx$ is:',
            options: ['$\\pi/4$', '$\\pi/2$', '$1$', '$\\pi/3$'],
            answerKey: '$\\pi/4$',
          },
          {
            id: 'jee-3',
            type: 'MCQ',
            marks: 4,
            question:
              'The hybridization and shape of $\\text{XeF}_4$ according to VSEPR theory are:',
            options: [
              '$sp^3d^2$, Square Planar',
              '$sp^3$, Tetrahedral',
              '$sp^3d$, See-Saw',
              '$sp^3d^2$, Octahedral',
            ],
            answerKey: '$sp^3d^2$, Square Planar',
          },
          {
            id: 'jee-4',
            type: 'MCQ',
            marks: 4,
            question:
              'For an ideal gas undergoing an isothermal reversible expansion from volume $V_1$ to $V_2$, the work done is:',
            options: [
              '$W = nRT\\ln(V_2/V_1)$',
              '$W = nC_v\\Delta T$',
              '$W = 0$',
              '$W = P(V_2 - V_1)$',
            ],
            answerKey: '$W = nRT\\ln(V_2/V_1)$',
          },
        ],
      },
    ],
  },
];

export const PRELOADED_EXAM_NOTES: PreloadedNoteDeck[] = [
  {
    id: 'note-light-10',
    classLabel: 'Class 10 · Science',
    subject: 'Physics',
    topicEn: 'Light: Reflection & Refraction (Class 10)',
    topicHi: 'प्रकाश का परावर्तन और अपवर्तन (कक्षा 10)',
    title: 'Light: Reflection & Refraction — NCERT Chapter 9',
    titleHi: 'प्रकाश: परावर्तन तथा अपवर्तन — NCERT अध्याय 9',
    summary:
      'Complete board-exam summary covering spherical mirror formulas, Snell’s law, refractive index, lens power, and New Cartesian Sign Convention.',
    summaryHi:
      'गोलीय दर्पण सूत्र, स्नेल का नियम, अपवर्तनांक, लेंस की क्षमता और चिह्न परिपाटी का संपूर्ण बोर्ड रिवीज़न।',
    keyTerms: [
      { term: 'Mirror Formula', definition: '$\\frac{1}{v} + \\frac{1}{u} = \\frac{1}{f}$ where $f = R/2$' },
      { term: 'Lens Formula', definition: '$\\frac{1}{v} - \\frac{1}{u} = \\frac{1}{f}$ and magnification $m = \\frac{v}{u}$' },
      { term: 'Snell’s Law', definition: '$\\frac{\\sin i}{\\sin r} = n_{21} = \\frac{n_2}{n_1} = \\frac{v_1}{v_2}$' },
      { term: 'Power of a Lens', definition: '$P = \\frac{1}{f(\\text{in m})}$ Dioptre ($\\text{D}$). Convex (+), Concave (-).' },
    ],
    keyTermsHi: [
      { term: 'दर्पण सूत्र', definition: '$\\frac{1}{v} + \\frac{1}{u} = \\frac{1}{f}$ जहाँ $f = R/2$' },
      { term: 'लेंस सूत्र', definition: '$\\frac{1}{v} - \\frac{1}{u} = \\frac{1}{f}$ तथा आवर्धन $m = \\frac{v}{u}$' },
      { term: 'स्नेल का नियम', definition: '$\\frac{\\sin i}{\\sin r} = n_{21} = \\frac{v_1}{v_2}$ (स्थिरांक)' },
      { term: 'लेंस की क्षमता', definition: '$P = \\frac{1}{f(\\text{मीटर में})}$ डायोप्टर ($\\text{D}$)। उत्तल (+), अवतल (-)।' },
    ],
    bulletPoints: [
      'Always take object distance $u$ as negative ($u < 0$) in both mirrors and lenses.',
      'Concave mirror forms a virtual, erect, magnified image only when object lies between Pole $P$ and Focus $F$.',
      'Convex mirror always forms a virtual, erect, diminished image — ideal for vehicle rear-view mirrors.',
      'A ray passing through the optical centre $O$ of a thin lens passes undeviated.',
    ],
    bulletPointsHi: [
      'दर्पण और लेंस दोनों में वस्तु की दूरी $u$ सदैव ऋणात्मक ($u < 0$) ली जाती है।',
      'अवतल दर्पण केवल तभी आभासी, सीधा व बड़ा प्रतिबिंब बनाता है जब वस्तु ध्रुव $P$ और फोकस $F$ के बीच हो।',
      'उत्तल दर्पण सदैव आभासी, सीधा और छोटा प्रतिबिंब बनाता है — इसलिए वाहनों के पश्च-दृश्य दर्पण में प्रयुक्त होता है।',
      'लेंस के प्रकाशिक केंद्र $O$ से गुजरने वाली किरण बिना विचलित हुए सीधी निकल जाती है।',
    ],
    examTips: 'Draw neat ray diagrams with arrows on every ray and clearly label $P, F, C$ or $O, F_1, 2F_1$ to earn full 5/5 marks.',
    examTipsHi: 'किरण आरेख में हर किरण पर तीर का निशान लगाना और $P, F, C$ या $O, F_1, 2F_1$ स्पष्ट लिखना पूरे 5/5 अंक दिलाता है।',
  },
  {
    id: 'note-electricity-10',
    classLabel: 'Class 10 · Science',
    subject: 'Physics',
    topicEn: 'Electricity & Ohm’s Law',
    topicHi: 'विद्युत धारा और ओम का नियम',
    title: 'Electricity & Electric Circuits — NCERT Chapter 11',
    titleHi: 'विद्युत धारा एवं परिपथ — NCERT अध्याय 11',
    summary:
      'High-yield revision of current, potential difference, Ohm’s Law, resistivity, series/parallel combinations, and Joule’s Law of Heating.',
    summaryHi:
      'विद्युत धारा, विभवांतर, ओम का नियम, प्रतिरोधकता, श्रेणी-समांतर संयोजन और जूल के तापन नियम का संपूर्ण सार।',
    keyTerms: [
      { term: 'Electric Current', definition: '$I = \\frac{Q}{t}$ (SI unit: Ampere, $1\\text{ A} = 1\\text{ C/s}$)' },
      { term: 'Ohm’s Law', definition: '$V = I \\cdot R$ at constant temperature ($R$ in Ohms $\\Omega$)' },
      { term: 'Resistivity', definition: '$R = \\rho \\frac{l}{A}$, SI unit of $\\rho$ is $\\Omega\\cdot\\text{m}$' },
      { term: 'Joule’s Heating Law', definition: '$H = I^2 R t = V I t = \\frac{V^2}{R}t$' },
    ],
    keyTermsHi: [
      { term: 'विद्युत धारा', definition: '$I = \\frac{Q}{t}$ (SI मात्रक: ऐम्पियर, $1\\text{ A} = 1\\text{ C/s}$)' },
      { term: 'ओम का नियम', definition: 'नियत ताप पर $V = I \\cdot R$ ($R$ का मात्रक ओम $\\Omega$)' },
      { term: 'प्रतिरोधकता', definition: '$R = \\rho \\frac{l}{A}$, $\\rho$ का मात्रक $\\Omega\\cdot\\text{m}$' },
      { term: 'जूल का तापन नियम', definition: '$H = I^2 R t = V I t = \\frac{V^2}{R}t$' },
    ],
    bulletPoints: [
      'Ammeter is always connected in series (low resistance); Voltmeter in parallel (high resistance).',
      'Commercial unit of electrical energy: $1\\text{ kWh} = 3.6 \\times 10^6\\text{ J}$.',
      'Tungsten has a very high melting point ($3380^\\circ\\text{C}$) so it is used for bulb filaments.',
      'Domestic appliances are wired in parallel so each gets full $220\\text{ V}$ and independent switching.',
    ],
    bulletPointsHi: [
      'अमीटर को सदैव श्रेणीक्रम में (कम प्रतिरोध) और वोल्टमीटर को समांतरक्रम में (उच्च प्रतिरोध) जोड़ा जाता है।',
      'विद्युत ऊर्जा का व्यावसायिक मात्रक: $1\\text{ यूनिट} = 1\\text{ kWh} = 3.6 \\times 10^6\\text{ J}$।',
      'टंगस्टन का गलनांक बहुत उच्च ($3380^\\circ\\text{C}$) होने के कारण इसका उपयोग बल्ब के तंतु में होता है।',
      'घरेलू परिपथ समांतरक्रम में होते हैं ताकि हर उपकरण को पूरा $220\\text{ V}$ मिले।',
    ],
    examTips: 'Write the given values in SI units first (convert minutes to seconds, kW to W) before substituting in $H = I^2 R t$.',
    examTipsHi: 'आंकिक प्रश्नों में पहले सभी मान SI मात्रक में बदलें (मिनट को सेकंड, kW को W में) फिर सूत्र लिखकर हल करें।',
  },
  {
    id: 'note-chem-reactions-10',
    classLabel: 'Class 10 · Science',
    subject: 'Chemistry',
    topicEn: 'Chemical Reactions and Equations',
    topicHi: 'रासायनिक अभिक्रियाएं एवं समीकरण',
    title: 'Chemical Reactions & Equations — NCERT Chapter 1',
    titleHi: 'रासायनिक अभिक्रियाएं एवं समीकरण — NCERT अध्याय 1',
    summary:
      'Types of chemical reactions, balancing equations, redox (oxidation & reduction), corrosion, and rancidity with board-favorite examples.',
    summaryHi:
      'रासायनिक अभिक्रियाओं के प्रकार, समीकरण संतुलन, रेडॉक्स (उपचयन-अपचयन), संक्षारण और विकृतगंधिता के महत्वपूर्ण उदाहरण।',
    keyTerms: [
      { term: 'Combination Reaction', definition: '$\\text{CaO}(s) + \\text{H}_2\\text{O}(l) \\rightarrow \\text{Ca(OH)}_2(aq) + \\text{Heat}$ (Exothermic)' },
      { term: 'Thermal Decomposition', definition: '$2\\text{FeSO}_4(s) \\xrightarrow{\\Delta} \\text{Fe}_2\\text{O}_3(s) + \\text{SO}_2(g) + \\text{SO}_3(g)$' },
      { term: 'Double Displacement', definition: '$\\text{Na}_2\\text{SO}_4 + \\text{BaCl}_2 \\rightarrow \\text{BaSO}_4\\downarrow (\\text{white ppt}) + 2\\text{NaCl}$' },
      { term: 'Redox Reaction', definition: '$\\text{CuO} + \\text{H}_2 \\xrightarrow{\\Delta} \\text{Cu} + \\text{H}_2\\text{O}$ (CuO reduced, $\\text{H}_2$ oxidised)' },
    ],
    keyTermsHi: [
      { term: 'संयोजन अभिक्रिया', definition: '$\\text{CaO}(s) + \\text{H}_2\\text{O}(l) \\rightarrow \\text{Ca(OH)}_2(aq) + \\text{ऊष्मा}$ (ऊष्माक्षेपी)' },
      { term: 'ऊष्मीय वियोजन', definition: '$2\\text{FeSO}_4(s) \\xrightarrow{\\Delta} \\text{Fe}_2\\text{O}_3(s) + \\text{SO}_2(g) + \\text{SO}_3(g)$' },
      { term: 'द्विविस्थापन अभिक्रिया', definition: '$\\text{Na}_2\\text{SO}_4 + \\text{BaCl}_2 \\rightarrow \\text{BaSO}_4\\downarrow (\\text{सफ़ेद अवक्षेप}) + 2\\text{NaCl}$' },
      { term: 'रेडॉक्स अभिक्रिया', definition: '$\\text{CuO} + \\text{H}_2 \\xrightarrow{\\Delta} \\text{Cu} + \\text{H}_2\\text{O}$ (CuO का अपचयन, $\\text{H}_2$ का उपचयन)' },
    ],
    bulletPoints: [
      'Respiration is an exothermic process because glucose oxidises to release energy.',
      'Silver chloride ($\\text{AgCl}$) turns grey in sunlight due to photolytic decomposition into $\\text{Ag}$ and $\\text{Cl}_2$.',
      'Chips packets are flushed with Nitrogen ($\\text{N}_2$) gas to prevent oxidation (rancidity).',
    ],
    bulletPointsHi: [
      'श्वसन एक ऊष्माक्षेपी अभिक्रिया है क्योंकि इसमें ग्लूकोज के ऑक्सीकरण से ऊर्जा मुक्त होती है।',
      'सूर्य के प्रकाश में $\\text{AgCl}$ वियोजित होकर धूसर रंग की चाँदी ($\\text{Ag}$) और $\\text{Cl}_2$ बनाता है।',
      'चिप्स की थैलियों में विकृतगंधिता रोकने के लिए नाइट्रोजन ($\\text{N}_2$) गैस भरी जाती है।',
    ],
    examTips: 'Always write physical state symbols $(s), (l), (g), (aq)$ and balance every atom on both sides.',
    examTipsHi: 'समीकरण लिखते समय भौतिक अवस्था $(s), (l), (g), (aq)$ और दोनों ओर परमाणुओं का संतुलन ज़रूर जाँचें।',
  },
  {
    id: 'note-electrostatics-12',
    classLabel: 'Class 12 · Physics',
    subject: 'Physics',
    topicEn: 'Electrostatics (Class 12 Physics)',
    topicHi: 'स्थिरवैद्युतिकी और गॉस की प्रमेय (कक्षा 12)',
    title: 'Electrostatics, Gauss’s Law & Potential — Class 12 NCERT',
    titleHi: 'स्थिरवैद्युतिकी, गॉस की प्रमेय एवं विभव — कक्षा 12 NCERT',
    summary:
      'Essential Class 12 Board & JEE/NEET revision covering Coulomb’s Law, Electric Dipole, Gauss’s Theorem applications, and Capacitors.',
    summaryHi:
      'कूलॉम का नियम, वैद्युत द्विध्रुव, गॉस की प्रमेय के अनुप्रयोग और समांतर प्लेट संधारित्र का त्वरित रिवीज़न।',
    keyTerms: [
      { term: 'Coulomb’s Law', definition: '$F = \\frac{1}{4\\pi\\varepsilon_0} \\frac{q_1 q_2}{r^2}$ where $\\frac{1}{4\\pi\\varepsilon_0} = 9 \\times 10^9\\text{ N}\\cdot\\text{m}^2/\\text{C}^2$' },
      { term: 'Dipole Field (Axial)', definition: '$E_{\\text{axial}} = \\frac{1}{4\\pi\\varepsilon_0}\\frac{2p}{r^3}$, and $E_{\\text{axial}} = 2 E_{\\text{equatorial}}$' },
      { term: 'Gauss’s Law', definition: '$\\Phi_E = \\oint \\vec{E}\\cdot d\\vec{A} = \\frac{q_{\\text{enclosed}}}{\\varepsilon_0}$' },
      { term: 'Parallel Plate Capacitor', definition: '$C = \\frac{K\\varepsilon_0 A}{d}$, stored energy $U = \\frac{1}{2}CV^2$' },
    ],
    keyTermsHi: [
      { term: 'कूलॉम का नियम', definition: '$F = \\frac{1}{4\\pi\\varepsilon_0} \\frac{q_1 q_2}{r^2}$, जहाँ $\\frac{1}{4\\pi\\varepsilon_0} = 9 \\times 10^9\\text{ N}\\cdot\\text{m}^2/\\text{C}^2$' },
      { term: 'द्विध्रुव अक्षीय क्षेत्र', definition: '$E_{\\text{अक्षीय}} = \\frac{1}{4\\pi\\varepsilon_0}\\frac{2p}{r^3}$ तथा $E_{\\text{अक्षीय}} = 2 E_{\\text{निरक्षीय}}$' },
      { term: 'गॉस की प्रमेय', definition: '$\\Phi_E = \\oint \\vec{E}\\cdot d\\vec{A} = \\frac{q_{\\text{कुल}}}{\\varepsilon_0}$' },
      { term: 'समांतर प्लेट संधारित्र', definition: '$C = \\frac{K\\varepsilon_0 A}{d}$, संचित ऊर्जा $U = \\frac{1}{2}CV^2$' },
    ],
    bulletPoints: [
      'Electric field inside a charged hollow conducting sphere is always zero ($E_{\\text{inside}} = 0$).',
      'Equipotential surfaces are always perpendicular to electric field lines; work done moving a charge on one is zero.',
      'Inserting a dielectric slab of constant $K$ increases capacitance $K$ times.',
    ],
    bulletPointsHi: [
      'आवेशित खोखले चालक गोले के भीतर वैद्युत क्षेत्र सदैव शून्य ($E_{\\text{भीतर}} = 0$) होता है।',
      'समविभव पृष्ठ सदैव वैद्युत बल रेखाओं के लंबवत होते हैं तथा इन पर आवेश ले जाने में किया गया कार्य शून्य होता है।',
      'परावैद्युत पदार्थ ($K$) रखने पर संधारित्र की धारिता $K$ गुना बढ़ जाती है।',
    ],
    examTips: 'Gauss’s Law derivations for infinite wire, infinite sheet, and spherical shell are repeated in almost every UP & CBSE Board exam.',
    examTipsHi: 'अनंत तार, अनंत समतल चादर व गोलीय कोश के लिए गॉस प्रमेय का निगमन UP और CBSE बोर्ड में लगभग हर वर्ष पूछा जाता है।',
  },
];

export const PRELOADED_FLASHCARD_DECKS: PreloadedFlashcardDeck[] = [
  {
    id: 'fc-physics-10',
    classLabel: 'Class 10 · Physics',
    subject: 'Physics',
    titleEn: 'Class 10 Physics Formulas (Light & Electricity)',
    titleHi: 'कक्षा 10 भौतिकी के मुख्य सूत्र (प्रकाश व विद्युत)',
    cards: [
      { front: 'Mirror Formula & Magnification', back: '$\\frac{1}{v} + \\frac{1}{u} = \\frac{1}{f}$ and $m = -\\frac{v}{u} = \\frac{h_i}{h_o}$' },
      { front: 'Lens Formula & Magnification', back: '$\\frac{1}{v} - \\frac{1}{u} = \\frac{1}{f}$ and $m = +\\frac{v}{u}$' },
      { front: 'Power of a Lens', back: '$P = \\frac{1}{f\\text{ (m)}} = \\frac{100}{f\\text{ (cm)}}$ Dioptre ($\\text{D}$)' },
      { front: 'Snell’s Law of Refraction', back: '$\\frac{\\sin i}{\\sin r} = \\frac{n_2}{n_1} = \\frac{v_1}{v_2}$' },
      { front: 'Ohm’s Law & Resistance', back: '$V = IR$, and $R = \\rho\\frac{l}{A}$' },
      { front: 'Equivalent Resistance (Series & Parallel)', back: 'Series: $R_s = R_1 + R_2 + \\dots$ | Parallel: $\\frac{1}{R_p} = \\frac{1}{R_1} + \\frac{1}{R_2} + \\dots$' },
      { front: 'Electric Power Formulas', back: '$P = VI = I^2 R = \\frac{V^2}{R}$ (Unit: Watt)' },
      { front: '1 Kilowatt-hour (1 Unit) in Joules', back: '$1\\text{ kWh} = 3.6 \\times 10^6\\text{ J}$' },
    ],
    cardsHi: [
      { front: 'दर्पण सूत्र व आवर्धन', back: '$\\frac{1}{v} + \\frac{1}{u} = \\frac{1}{f}$ तथा $m = -\\frac{v}{u} = \\frac{h_i}{h_o}$' },
      { front: 'लेंस सूत्र व आवर्धन', back: '$\\frac{1}{v} - \\frac{1}{u} = \\frac{1}{f}$ तथा $m = +\\frac{v}{u}$' },
      { front: 'लेंस की क्षमता ($P$)', back: '$P = \\frac{1}{f\\text{ (मीटर)}} = \\frac{100}{f\\text{ (सेमी)}}$ डायोप्टर ($\\text{D}$)' },
      { front: 'स्नेल का अपवर्तन नियम', back: '$\\frac{\\sin i}{\\sin r} = \\frac{n_2}{n_1} = \\frac{v_1}{v_2}$' },
      { front: 'ओम का नियम व प्रतिरोधकता', back: '$V = IR$, तथा $R = \\rho\\frac{l}{A}$' },
      { front: 'श्रेणी व समांतर तुल्य प्रतिरोध', back: 'श्रेणी: $R_s = R_1 + R_2$ | समांतर: $\\frac{1}{R_p} = \\frac{1}{R_1} + \\frac{1}{R_2}$' },
      { front: 'विद्युत शक्ति ($P$) के सूत्र', back: '$P = VI = I^2 R = \\frac{V^2}{R}$ (मात्रक: वाट)' },
      { front: '1 किलोवाट-घंटा (1 यूनिट) कितने जूल?', back: '$1\\text{ kWh} = 3.6 \\times 10^6\\text{ J}$' },
    ],
  },
  {
    id: 'fc-trig-10',
    classLabel: 'Class 10–12 · Maths',
    subject: 'Mathematics',
    titleEn: 'Trigonometry Identities & Formulas',
    titleHi: 'त्रिकोणमिति के महत्वपूर्ण सूत्र',
    cards: [
      { front: 'Three Fundamental Pythagorean Identities', back: '$\\sin^2\\theta + \\cos^2\\theta = 1$, $1 + \\tan^2\\theta = \\sec^2\\theta$, $1 + \\cot^2\\theta = \\csc^2\\theta$' },
      { front: 'Exact values of $\\sin 30^\\circ, 45^\\circ, 60^\\circ$', back: '$\\sin 30^\\circ = \\frac{1}{2},\\; \\sin 45^\\circ = \\frac{1}{\\sqrt{2}},\\; \\sin 60^\\circ = \\frac{\\sqrt{3}}{2}$' },
      { front: 'Exact values of $\\tan 30^\\circ, 45^\\circ, 60^\\circ$', back: '$\\tan 30^\\circ = \\frac{1}{\\sqrt{3}},\\; \\tan 45^\\circ = 1,\\; \\tan 60^\\circ = \\sqrt{3}$' },
      { front: 'Double Angle Formula for $\\sin 2A$', back: '$\\sin 2A = 2\\sin A\\cos A = \\frac{2\\tan A}{1 + \\tan^2 A}$' },
      { front: 'Double Angle Formula for $\\cos 2A$', back: '$\\cos 2A = \\cos^2 A - \\sin^2 A = 2\\cos^2 A - 1 = 1 - 2\\sin^2 A$' },
      { front: 'Quadratic Formula & Discriminant', back: '$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$, where $D = b^2 - 4ac$' },
    ],
    cardsHi: [
      { front: 'तीनों मूल त्रिकोणमितीय सर्वसमिकाएं', back: '$\\sin^2\\theta + \\cos^2\\theta = 1$, $1 + \\tan^2\\theta = \\sec^2\\theta$, $1 + \\cot^2\\theta = \\csc^2\\theta$' },
      { front: '$\\sin 30^\\circ, 45^\\circ, 60^\\circ$ के मान', back: '$\\sin 30^\\circ = \\frac{1}{2},\\; \\sin 45^\\circ = \\frac{1}{\\sqrt{2}},\\; \\sin 60^\\circ = \\frac{\\sqrt{3}}{2}$' },
      { front: '$\\tan 30^\\circ, 45^\\circ, 60^\\circ$ के मान', back: '$\\tan 30^\\circ = \\frac{1}{\\sqrt{3}},\\; \\tan 45^\\circ = 1,\\; \\tan 60^\\circ = \\sqrt{3}$' },
      { front: '$\\sin 2A$ का सूत्र', back: '$\\sin 2A = 2\\sin A\\cos A = \\frac{2\\tan A}{1 + \\tan^2 A}$' },
      { front: '$\\cos 2A$ के तीनों रूप', back: '$\\cos 2A = \\cos^2 A - \\sin^2 A = 2\\cos^2 A - 1 = 1 - 2\\sin^2 A$' },
      { front: 'द्विघात सूत्र (श्रीधराचार्य सूत्र)', back: '$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$, विविक्तकर $D = b^2 - 4ac$' },
    ],
  },
  {
    id: 'fc-organic-12',
    classLabel: 'Class 12 · Chemistry / NEET / JEE',
    subject: 'Chemistry',
    titleEn: 'Organic Chemistry Named Reactions',
    titleHi: 'कार्बनिक रसायन की प्रमुख अभिक्रियाएं',
    cards: [
      { front: 'Wurtz Reaction', back: '$2R-X + 2\\text{Na} \\xrightarrow{\\text{Dry Ether}} R-R + 2\\text{NaX}$ (Symmetrical higher alkanes)' },
      { front: 'Aldol Condensation', back: 'Aldehydes/ketones with $\\alpha$-H react in dilute $\\text{NaOH}$ to form $\\beta$-hydroxy carbonyl, then $\\alpha,\\beta$-unsaturated carbonyl on heating.' },
      { front: 'Cannizzaro Reaction', back: 'Aldehydes WITHOUT $\\alpha$-H (like $\\text{HCHO}, \\text{C}_6\\text{H}_5\\text{CHO}$) undergo self oxidation-reduction in conc. $\\text{NaOH}$ to give alcohol + carboxylic salt.' },
      { front: 'Reimer–Tiemann Reaction', back: 'Phenol $+ \\text{CHCl}_3 + \\text{aq. NaOH} \\rightarrow$ Salicylaldehyde (ortho-hydroxybenzaldehyde).' },
      { front: 'Sandmeyer Reaction', back: 'Benzene diazonium chloride $+ \\text{CuCl/HCl} \\rightarrow$ Chlorobenzene $+ \\text{N}_2$.' },
      { front: 'Markovnikov’s Rule', back: 'In unsymmetrical alkene addition of $\\text{HX}$, the negative part ($X^-$) attaches to the carbon with FEWER hydrogen atoms.' },
    ],
    cardsHi: [
      { front: 'वुर्ट्ज अभिक्रिया (Wurtz Reaction)', back: '$2R-X + 2\\text{Na} \\xrightarrow{\\text{शुष्क ईथर}} R-R + 2\\text{NaX}$ (उच्च सममित ऐल्केन)' },
      { front: 'ऐल्डॉल संघनन (Aldol Condensation)', back: '$\\alpha$-हाइड्रोजन युक्त ऐल्डिहाइड/कीटोन तनु $\\text{NaOH}$ में $\\beta$-हाइड्रॉक्सी यौगिक बनाते हैं।' },
      { front: 'कैनिज़ारो अभिक्रिया (Cannizzaro)', back: 'बिना $\\alpha$-H वाले ऐल्डिहाइड ($\\text{HCHO}, \\text{C}_6\\text{H}_5\\text{CHO}$) सांद्र $\\text{NaOH}$ में ऐल्कोहॉल + कार्बोक्सिलेट लवण बनाते हैं।' },
      { front: 'राइमर-टीमन अभिक्रिया', back: 'फ़ीनॉल $+ \\text{CHCl}_3 + \\text{NaOH} \\rightarrow$ सैलिसिलैल्डिहाइड।' },
      { front: 'सैंडमेयर अभिक्रिया', back: 'बेंजीन डाइऐजोनियम क्लोराइड $+ \\text{CuCl/HCl} \\rightarrow$ क्लोरोबेंजीन $+ \\text{N}_2$।' },
      { front: 'मार्कोनीकॉफ का नियम', back: 'असममित ऐल्कीन में $\\text{HX}$ के योग में ऋणात्मक भाग उस कार्बन से जुड़ता है जहाँ कम हाइड्रोजन परमाणु हों।' },
    ],
  },
  {
    id: 'fc-bio-neet',
    classLabel: 'Class 10–12 · NEET Biology',
    subject: 'Biology',
    titleEn: 'NCERT Biology Key Facts & Cell Biology',
    titleHi: 'कोशिका और पादप ऊतक · NEET NCERT तथ्य',
    cards: [
      { front: 'Powerhouse of the Cell & ATP site', back: 'Mitochondria — double-membraned organelle where Krebs cycle & oxidative phosphorylation generate ATP.' },
      { front: 'Suicidal Bags of the Cell', back: 'Lysosomes — contain hydrolytic enzymes (acid hydrolases) active at acidic pH.' },
      { front: 'Site of Photosynthesis Light & Dark Reactions', back: 'Light reaction: Thylakoid membranes (Grana) | Calvin Cycle (Dark reaction): Stroma of Chloroplast.' },
      { front: 'Mendel’s Dihybrid Cross Phenotypic Ratio', back: '$9 : 3 : 3 : 1$ (Round Yellow : Round Green : Wrinkled Yellow : Wrinkled Green)' },
      { front: 'Universal Donor & Universal Recipient Blood Groups', back: 'Universal Donor: O negative ($O^-$) | Universal Recipient: AB positive ($AB^+$).' },
      { front: 'Functional Unit of Kidney', back: 'Nephron — consists of Bowman’s capsule, Glomerulus, PCT, Loop of Henle, DCT & Collecting Duct.' },
    ],
    cardsHi: [
      { front: 'कोशिका का ऊर्जा गृह (Powerhouse)', back: 'माइटोकॉन्ड्रिया — दोहरी झिल्ली वाला अंगक जहाँ क्रेब्स चक्र व ATP का निर्माण होता है।' },
      { front: 'कोशिका की आत्मघाती थैली', back: 'लाइसोसोम — इसमें जल-अपघटनी एंजाइम (Hydrolytic enzymes) होते हैं।' },
      { front: 'प्रकाश व अप्रकाश अभिक्रिया कहाँ होती है?', back: 'प्रकाश अभिक्रिया: ग्रेना (थायलाकोइड) | केल्विन चक्र: हरितलवक के स्ट्रोमा में।' },
      { front: 'मेंडल के द्विसंकर संकरण का फीनोटाइप अनुपात', back: '$9 : 3 : 3 : 1$' },
      { front: 'सर्वदाता व सर्वग्राही रक्त समूह', back: 'सर्वदाता: $O^-$ | सर्वग्राही: $AB^+$' },
      { front: 'वृक्क (Kidney) की क्रियात्मक इकाई', back: 'नेफ्रॉन (वृक्काणु) — बोमन संपुट, ग्लोमेरुलस, हेनले का लूप आदि।' },
    ],
  },
];

export const PRELOADED_STUDY_PLANS: Record<string, StudyPlan> = {
  'class10-board-14': {
    examName: 'Class 10 Board Exam (NCERT · 14-Day Revision Sprint)',
    totalDays: 14,
    schedule: [
      {
        day: 1,
        topics: ['Physics: Light — Reflection & Refraction', 'Maths: Real Numbers & Polynomials'],
        tasks: ['Draw all 6 concave mirror ray diagrams', 'Solve 10 NCERT mirror/lens numericals', 'Revise Euclid & irrationality proofs'],
        tip: 'Always check sign convention before solving optics numericals.',
      },
      {
        day: 2,
        topics: ['Chemistry: Chemical Reactions & Equations', 'Maths: Pair of Linear Equations'],
        tasks: ['Balance 15 board reactions', 'Practice elimination & substitution methods', 'Take 10-question Science MCQ quiz'],
        tip: 'Memorise colour changes of FeSO4, Pb(NO3)2, and CuSO4.',
      },
      {
        day: 3,
        topics: ['Biology: Life Processes (Nutrition & Respiration)', 'English: Unseen Passage & Letter'],
        tasks: ['Label human heart & nephron diagrams', 'Write 2 formal letters in board format'],
        tip: 'Clean labelled diagrams fetch easy full marks in Biology.',
      },
      {
        day: 4,
        topics: ['Physics: Electricity & Ohm’s Law', 'Maths: Quadratic Equations'],
        tasks: ['Solve 12 series-parallel circuit problems', 'Practice Discriminant & word problems'],
        tip: 'Convert kWh to Joules carefully ($1\\text{ kWh} = 3.6\\times 10^6\\text{ J}$).',
      },
      {
        day: 5,
        topics: ['Chemistry: Acids, Bases & Salts', 'Social Science: Nationalism in India'],
        tasks: ['Revise Plaster of Paris, Washing Soda & Bleaching Powder', 'Create timeline of 1915–1942 events'],
        tip: 'Write dates and movements in bullet points for History answers.',
      },
      {
        day: 6,
        topics: ['Maths: Trigonometry & Heights/Distances', 'Hindi: व्याकरण एवं निबंध अभ्यास'],
        tasks: ['Memorise trigonometric table 0°–90°', 'Solve 8 application problems of elevation/depression'],
        tip: 'Never skip drawing the right-angled triangle sketch.',
      },
      {
        day: 7,
        topics: ['Full-Length Mock Test #1 (Science + Maths Review)'],
        tasks: ['Attempt UP/CBSE Class 10 Preloaded Model Paper in 3 hours', 'Audit every mistake in your Notebook'],
        tip: 'Simulate real exam timing with zero distractions using Focus Timer.',
      },
    ],
  },
  'neet-ncert-15': {
    examName: 'NEET UG NCERT Biology & Chemistry 15-Day Power Plan',
    totalDays: 15,
    schedule: [
      {
        day: 1,
        topics: ['Biology: Cell — The Unit of Life & Cell Cycle', 'Chemistry: Chemical Bonding & VSEPR'],
        tasks: ['Read NCERT line-by-line & highlight bold terms', 'Solve 45 NCERT-based MCQs', 'Revise hybridization table'],
        tip: '90% of NEET Biology comes straight from NCERT diagrams and summary boxes.',
      },
      {
        day: 2,
        topics: ['Biology: Photosynthesis & Respiration in Plants', 'Physics: Kinematics & Laws of Motion'],
        tasks: ['Compare C3 vs C4 pathway in a table', 'Practice 30 projectile & pulley problems'],
        tip: 'Track negative marking (-1) strictly during MCQ practice.',
      },
      {
        day: 3,
        topics: ['Biology: Principles of Inheritance & Molecular Basis', 'Chemistry: Organic Named Reactions'],
        tasks: ['Solve 20 pedigree & dihybrid cross MCQs', 'Flip through Organic Named Reactions flashcards'],
        tip: 'Revise DNA replication enzymes and Lac Operon diagram twice.',
      },
      {
        day: 4,
        topics: ['Biology: Human Physiology (Digestion, Breathing, Circulation)', 'Physics: Electrostatics & Current Electricity'],
        tasks: ['Practice ECG waves & cardiac output formulas', 'Solve 25 capacitor & Kirchhoff loop MCQs'],
        tip: 'Keep a single error-log page for formulas you forget.',
      },
      {
        day: 5,
        topics: ['Full NEET Mock Paper + Mistake Analysis'],
        tasks: ['Attempt the preloaded NEET UG Mock Paper', 'Review every wrong answer rationale'],
        tip: 'Speed target: Biology 45 mins, Chemistry 50 mins, Physics 75 mins.',
      },
    ],
  },
};

export const PRELOADED_QUIZ_SETS: Record<string, Question[]> = {
  'Science-Class 10': [
    {
      id: 'pq-s10-1',
      question: 'The focal length of a convex mirror whose radius of curvature is $32\\text{ cm}$ is:',
      options: ['$+16\\text{ cm}$', '$-16\\text{ cm}$', '$+64\\text{ cm}$', '$-32\\text{ cm}$'],
      correctAnswer: 0,
      rationale: 'For a spherical mirror, $f = R/2$. A convex mirror has positive focal length: $f = +32/2 = +16\\text{ cm}$.',
      level: 'Class 10',
    },
    {
      id: 'pq-s10-2',
      question: 'Which gas is evolved when dilute hydrochloric acid reacts with zinc granules?',
      options: ['Hydrogen ($\\text{H}_2$)', 'Oxygen ($\\text{O}_2$)', 'Carbon dioxide ($\\text{CO}_2$)', 'Chlorine ($\\text{Cl}_2$)'],
      correctAnswer: 0,
      rationale: '$\\text{Zn} + 2\\text{HCl} \\rightarrow \\text{ZnCl}_2 + \\text{H}_2\\uparrow$. Hydrogen burns with a characteristic pop sound.',
      level: 'Class 10',
    },
    {
      id: 'pq-s10-3',
      question: 'The SI unit of electrical resistivity ($\\rho$) is:',
      options: ['$\\Omega\\cdot\\text{m}$', '$\\Omega/\\text{m}$', '$\\Omega$', '$\\text{V/A}$'],
      correctAnswer: 0,
      rationale: 'Since $R = \\rho l / A$, $\\rho = R A / l$, giving unit $\\Omega \\cdot \\text{m}^2 / \\text{m} = \\Omega\\cdot\\text{m}$.',
      level: 'Class 10',
    },
    {
      id: 'pq-s10-4',
      question: 'In human beings, breakdown of pyruvate to give $\\text{CO}_2$, water, and energy takes place in:',
      options: ['Mitochondria', 'Cytoplasm', 'Chloroplast', 'Nucleus'],
      correctAnswer: 0,
      rationale: 'Aerobic respiration completes inside mitochondria via the Krebs cycle, yielding maximum ATP.',
      level: 'Class 10',
    },
    {
      id: 'pq-s10-5',
      question: 'Which of the following is the chemical formula of Plaster of Paris?',
      options: ['$\\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O}$', '$\\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}$', '$\\text{CaCO}_3$', '$\\text{CaOCl}_2$'],
      correctAnswer: 0,
      rationale: 'Heating gypsum ($\\text{CaSO}_4\\cdot 2\\text{H}_2\\text{O}$) at $373\\text{ K}$ yields Plaster of Paris ($\\text{CaSO}_4\\cdot\\frac{1}{2}\\text{H}_2\\text{O}$).',
      level: 'Class 10',
    },
  ],
  'Mathematics-Class 10': [
    {
      id: 'pq-m10-1',
      question: 'If the roots of $kx^2 - 2\\sqrt{5}x + 4 = 0$ are real and equal, the value of $k$ is:',
      options: ['$5/4$', '$4/5$', '$5$', '$2$'],
      correctAnswer: 0,
      rationale: 'For equal roots, $D = b^2 - 4ac = 0 \\Rightarrow (-2\\sqrt{5})^2 - 4(k)(4) = 0 \\Rightarrow 20 = 16k \\Rightarrow k = 5/4$.',
      level: 'Class 10',
    },
    {
      id: 'pq-m10-2',
      question: 'The value of $9\\sec^2 A - 9\\tan^2 A$ is:',
      options: ['$9$', '$1$', '$8$', '$0$'],
      correctAnswer: 0,
      rationale: '$9(\\sec^2 A - \\tan^2 A) = 9(1) = 9$.',
      level: 'Class 10',
    },
    {
      id: 'pq-m10-3',
      question: 'What is the 10th term of the A.P. $2, 7, 12, \\dots$?',
      options: ['$47$', '$45$', '$52$', '$42$'],
      correctAnswer: 0,
      rationale: '$a_{10} = a + 9d = 2 + 9(5) = 47$.',
      level: 'Class 10',
    },
    {
      id: 'pq-m10-4',
      question: 'The probability of an impossible event is always:',
      options: ['$0$', '$1$', '$0.5$', '$-1$'],
      correctAnswer: 0,
      rationale: 'An impossible event has 0 favourable outcomes, so $P(E) = 0$.',
      level: 'Class 10',
    },
  ],
  'Physics-Class 12': [
    {
      id: 'pq-p12-1',
      question: 'Two point charges $+q$ and $-q$ are separated by distance $2a$. The electric potential at the midpoint is:',
      options: ['$0$', '$\\frac{2kq}{a}$', '$\\frac{kq}{a}$', '$-\\frac{kq}{a}$'],
      correctAnswer: 0,
      rationale: 'Potential is a scalar: $V = \\frac{kq}{a} + \\frac{k(-q)}{a} = 0$.',
      level: 'Class 12',
    },
    {
      id: 'pq-p12-2',
      question: 'Lenz’s law is a direct consequence of the law of conservation of:',
      options: ['Energy', 'Charge', 'Angular Momentum', 'Mass'],
      correctAnswer: 0,
      rationale: 'Mechanical work done against the opposing induced force is converted into electrical energy.',
      level: 'Class 12',
    },
    {
      id: 'pq-p12-3',
      question: 'In Young’s double-slit experiment, if the slit separation $d$ is halved, the fringe width $\\beta$ becomes:',
      options: ['Double ($2\\beta$)', 'Half ($\\beta/2$)', 'Four times ($4\\beta$)', 'Unchanged'],
      correctAnswer: 0,
      rationale: '$\\beta = \\frac{\\lambda D}{d}$. Halving $d$ doubles $\\beta$.',
      level: 'Class 12',
    },
  ],
};
