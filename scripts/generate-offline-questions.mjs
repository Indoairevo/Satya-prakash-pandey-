#!/usr/bin/env node
/**
 * Adds a fresh batch of deterministic, answerable offline questions on every
 * scheduled GitHub Actions run. It never deletes existing questions.
 */
import fs from 'node:fs';

const target = 'data/generatedOfflineQuestionBank.ts';
const subjects = {
  Mathematics: [
    ['What is the HCF of 18 and 24?',['3','6','9','12'],1,'The common factors are 1, 2, 3 and 6; the greatest is 6.'],
    ['What is 15% of 200?',['15','20','30','40'],2,'15/100 × 200 = 30.'],
    ['The sum of angles of a triangle is:',['90°','180°','270°','360°'],1,'The interior angles of every triangle add to 180°.'],
    ['If x + 7 = 12, x equals:',['3','4','5','6'],2,'Subtract 7 from both sides: x = 5.']
  ],
  Physics: [
    ['Which quantity is measured in newtons?',['Mass','Force','Power','Energy'],1,'The SI unit of force is the newton.'],
    ['Speed is calculated as:',['Time ÷ distance','Distance ÷ time','Mass × acceleration','Force ÷ area'],1,'Speed = distance/time.'],
    ['Which device converts electrical energy to mechanical energy?',['Motor','Cell','Resistor','Fuse'],0,'An electric motor converts electrical energy into mechanical motion.'],
    ['Light travels fastest in:',['Glass','Water','Vacuum','Diamond'],2,'Light has its maximum speed in vacuum.']
  ],
  Chemistry: [
    ['Which element has the symbol Na?',['Nitrogen','Sodium','Neon','Nickel'],1,'Na is the chemical symbol for sodium.'],
    ['A substance with pH less than 7 is generally:',['Acidic','Basic','Neutral','Salty'],0,'pH below 7 indicates acidity at standard conditions.'],
    ['Which gas supports combustion?',['Nitrogen','Oxygen','Carbon dioxide','Hydrogen'],1,'Oxygen supports combustion.'],
    ['Rusting of iron requires oxygen and:',['Helium','Moisture','Nitrogen only','Salt only'],1,'Iron rusts in the presence of oxygen and water/moisture.']
  ],
  Biology: [
    ['Which organ pumps blood through the human body?',['Lungs','Kidney','Heart','Liver'],2,'The heart pumps blood through the circulatory system.'],
    ['Plants make food mainly by:',['Respiration','Photosynthesis','Digestion','Transpiration'],1,'Photosynthesis uses light energy to make food.'],
    ['Which blood cells help fight infection?',['Red blood cells','White blood cells','Platelets','Plasma only'],1,'White blood cells are important for immune defense.'],
    ['The green pigment in leaves is called:',['Haemoglobin','Chlorophyll','Keratin','Melanin'],1,'Chlorophyll absorbs light for photosynthesis.']
  ],
  Geography: [
    ['Which is the largest ocean?',['Atlantic','Indian','Pacific','Arctic'],2,'The Pacific Ocean is the largest ocean.'],
    ['The Tropic of Cancer passes through:',['India','Australia','Brazil only','South Africa'],0,'The Tropic of Cancer crosses India.'],
    ['Which instrument measures atmospheric pressure?',['Thermometer','Barometer','Rain gauge','Anemometer'],1,'A barometer measures atmospheric pressure.'],
    ['Black soil is especially suitable for:',['Cotton','Tea only','Jute only','Coconut only'],0,'Black soil is well known for supporting cotton cultivation.']
  ],
  History: [
    ['Who was the first Mughal emperor in India?',['Akbar','Babur','Humayun','Shah Jahan'],1,'Babur founded the Mughal Empire in India after the First Battle of Panipat.'],
    ['The Quit India Movement began in:',['1919','1930','1942','1947'],2,'The Quit India Movement was launched in August 1942.'],
    ['Who founded the Brahmo Samaj?',['Raja Rammohan Roy','Swami Vivekananda','Dayanand Saraswati','Tilak'],0,'Raja Rammohan Roy founded the Brahmo Samaj in 1828.'],
    ['The First Battle of Panipat was fought in:',['1526','1556','1761','1857'],0,'Babur defeated Ibrahim Lodi at Panipat in 1526.']
  ],
  Economics: [
    ['Which sector converts raw materials into finished goods?',['Primary','Secondary','Tertiary','Public only'],1,'Manufacturing belongs to the secondary sector.'],
    ['Inflation means a general:',['Fall in prices','Rise in prices','Fall in population','Rise in exports only'],1,'Inflation is a sustained rise in the general price level.'],
    ['A bank deposit that can be withdrawn on demand is called:',['Demand deposit','Fixed asset','Capital good','Bond only'],0,'Demand deposits can generally be withdrawn when needed.'],
    ['Which is a renewable resource?',['Coal','Petroleum','Solar energy','Natural gas'],2,'Solar energy is replenished naturally.']
  ],
  'Political Science': [
    ['The Constitution of India came into effect on:',['15 August 1947','26 January 1950','26 November 1949','2 October 1950'],1,'The Constitution came into force on 26 January 1950.'],
    ['India follows which system of government at the Union level?',['Presidential','Parliamentary','Absolute monarchy','Military'],1,'India has a parliamentary system at the Union level.'],
    ['Fundamental Rights are guaranteed by the:',['Constitution','Census','Budget only','Election symbol'],0,'Fundamental Rights are part of the Constitution.'],
    ['The head of the Indian state is the:',['Prime Minister','President','Chief Justice','Speaker'],1,'The President is the constitutional head of the Indian state.']
  ],
  English: [
    ['Choose the antonym of “ancient”.',['Old','Modern','Historic','Past'],1,'Modern is the opposite of ancient.'],
    ['“She runs quickly.” The word “quickly” is a:',['Noun','Adjective','Adverb','Pronoun'],2,'Quickly describes how she runs, so it is an adverb.'],
    ['Choose the correct plural of “child”.',['Childs','Childes','Children','Childrens'],2,'The standard plural form is children.'],
    ['Which is a proper noun?',['city','river','India','country'],2,'India is the specific name of a country.']
  ],
  Hindi: [
    ['“राम स्कूल जाता है।” वाक्य में “राम” क्या है?',['क्रिया','संज्ञा','विशेषण','अव्यय'],1,'राम व्यक्ति का नाम है, इसलिए यह व्यक्तिवाचक संज्ञा है.'],
    ['“सुंदर फूल” में “सुंदर” क्या है?',['संज्ञा','सर्वनाम','विशेषण','क्रिया'],2,'सुंदर, फूल की विशेषता बताता है.'],
    ['“दिन” का विलोम क्या है?',['सुबह','रात','सूरज','समय'],1,'दिन का सामान्य विलोम रात है.'],
    ['“जल” का पर्यायवाची क्या है?',['अग्नि','पानी','वायु','आकाश'],1,'जल का सामान्य पर्यायवाची पानी है.']
  ],
  'Computer Science': [
    ['Which component performs most calculations in a computer?',['CPU','Keyboard','Monitor','Mouse'],0,'The CPU executes instructions and performs calculations.'],
    ['Which storage is volatile?',['RAM','SSD','Hard disk','DVD'],0,'RAM normally loses its contents when power is removed.'],
    ['What does URL stand for?',['Uniform Resource Locator','Universal Read Link','User Routing Language','Unified Remote Login'],0,'URL stands for Uniform Resource Locator.'],
    ['Which protocol is commonly used for secure web browsing?',['HTTP','HTTPS','FTP only','SMTP'],1,'HTTPS adds encryption and authentication to HTTP connections.']
  ],
  'General Knowledge': [
    ['What is the capital of Japan?',['Seoul','Tokyo','Beijing','Bangkok'],1,'Tokyo is the capital of Japan.'],
    ['Which is the largest planet in our Solar System?',['Earth','Mars','Jupiter','Saturn'],2,'Jupiter is the largest planet.'],
    ['How many continents are commonly taught?',['5','6','7','8'],2,'The common school model has seven continents.'],
    ['Which vitamin is commonly produced in skin with sunlight exposure?',['Vitamin A','Vitamin B12','Vitamin C','Vitamin D'],3,'Sunlight enables the skin to synthesize vitamin D.']
  ],
  Reasoning: [
    ['Find the next number: 3, 6, 12, 24, ?',['36','42','48','54'],2,'Each term is doubled.'],
    ['Find the odd one out: 2, 4, 8, 16, 18',['2','8','16','18'],3,'18 does not follow the doubling pattern.'],
    ['If all cats are animals and Tom is a cat, Tom is an:',['Animal','Plant','Object','Bird'],0,'Tom belongs to the set of cats, and cats are animals.'],
    ['Complete: AZ, BY, CX, DW, ?',['EV','EU','FV','EW'],0,'The first letters increase and the second letters decrease.']
  ],
  Pedagogy: [
    ['Assessment used during teaching to improve learning is:',['Formative','Summative only','Diagnostic only','No assessment'],0,'Formative assessment provides feedback during instruction.'],
    ['Learning by doing is strongly associated with:',['Experiential learning','Passive copying','Punishment','Memorization only'],0,'Experiential learning uses direct activity and reflection.'],
    ['A lesson objective should ideally be:',['Unclear','Measurable','Hidden','Unrelated'],1,'Measurable objectives make learning outcomes clearer.'],
    ['Inclusive education aims to:',['Exclude differences','Support diverse learners together','Teach only one learner','Remove accessibility'],1,'Inclusive education seeks meaningful participation for diverse learners.']
  ],
  Sociology: [
    ['Socialization helps individuals learn:',['Social norms and roles','Only mathematics','Only biology','Nothing about society'],0,'Socialization transmits norms, values and roles.'],
    ['A group with close personal relationships is often called:',['Primary group','Mass media','Institution only','Market'],0,'Primary groups involve close and enduring interpersonal relationships.'],
    ['Culture includes shared:',['Values and practices','Only buildings','Only money','Only laws'],0,'Culture includes learned values, beliefs, norms and practices.'],
    ['A family is an example of a:',['Social institution','Chemical element','Weather system','Planet'],0,'Family is a major social institution.']
  ],
  Psychology: [
    ['The ability to remember information is called:',['Memory','Digestion','Reflex only','Circulation'],0,'Memory involves encoding, storing and retrieving information.'],
    ['Learning through consequences is central to:',['Operant conditioning','Astronomy','Geology','Photosynthesis'],0,'Operant conditioning studies how consequences shape behavior.'],
    ['The process of interpreting sensory information is:',['Perception','Evaporation','Osmosis','Respiration'],0,'Perception involves organizing and interpreting sensory input.'],
    ['A goal-directed process that energizes behavior is called:',['Motivation','Gravity','Refraction','Diffusion'],0,'Motivation energizes and directs behavior toward goals.']
  ]
};

const header = `// AUTO-GENERATED. Do not edit manually.\n// New questions are appended by .github/workflows/auto-offline-learning-pr.yml\nimport { Question, Subject } from '../types';\n\nexport const GENERATED_OFFLINE_QUESTIONS: Partial<Record<Subject, Question[]>> = `;
const footer = '\n;\n';

let existing = {};
if (fs.existsSync(target)) {
  const raw = fs.readFileSync(target, 'utf8');
  const start = raw.indexOf('= ');
  const end = raw.lastIndexOf(';');
  if (start >= 0 && end > start) {
    try { existing = Function('return (' + raw.slice(start + 2, end) + ')')(); } catch {}
  }
}

const now = new Date();
const seed = now.toISOString().replace(/\D/g, '').slice(0, 12);
const subjectsList = Object.keys(subjects);
let added = 0;
const MAX_PER_RUN = 20;
const normalize = (value) => String(value).trim().toLowerCase().replace(/\\s+/g, ' ');
const existingQuestionTexts = new Set(Object.values(existing).flat().map((q) => normalize(q?.question || '')));
for (let i = 0; i < subjectsList.length && added < MAX_PER_RUN; i++) {
  const subject = subjectsList[(Number(seed.slice(-2)) + i) % subjectsList.length];
  const pool = subjects[subject];
  const template = pool[(Number(seed.slice(-4)) + i) % pool.length];
  const id = `auto-${seed}-${subject.toLowerCase().replace(/[^a-z0-9]+/g,'-')}-${i}`;
  const already = Object.values(existing).flat().some((q) => q && q.id === id);
  const questionText = normalize(template[0]);
  if (already || existingQuestionTexts.has(questionText)) continue;
  if (!existing[subject]) existing[subject] = [];
  existing[subject].push({
    id,
    question: template[0],
    options: template[1],
    correctAnswer: template[2],
    rationale: template[3],
    level: subject === 'Pedagogy' ? 'B.Ed' : subject === 'Sociology' ? 'B.A' : 'Class 10'
  });
  existingQuestionTexts.add(questionText);
  added++;
}

fs.writeFileSync(target, header + JSON.stringify(existing, null, 2) + footer);
console.log(`Added ${added} offline questions. Total: ${Object.values(existing).flat().length}`);
