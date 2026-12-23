"""RBSE (Board of Secondary Education, Rajasthan) syllabus for session 2026-27, Classes 9 and 10.

Source: the board's own syllabus PDFs (https://rajeduboard.rajasthan.gov.in/anudeshika-etc/anudeshika-syllabus.htm):
  09_2027.pdf (Class 9)   10_2027.pdf (Class 10)
RBSE prescribes the NCERT books for Mathematics and Science, so chapter numbers follow those books.
Marks are the chapter's share of the theory paper (Class 10: 80 marks + 20 sessional; Class 9: 100 marks).
Topics are taken from the syllabus's own topic list for each chapter, shortened. Re-check against the
board's PDF every session: RBSE revises the syllabus and the marks most years.

Each subject: [(chapter number, English title, Hindi title, theory marks, [topics])].
The four demo chapters (with quizzes and sample notes) use the topic names the demo questions are tagged with.
"""

BOARD = "RBSE"
SESSION = "2026-27"

SYLLABUS = {
    ("Mathematics", 10): [
        (1, "Real Numbers", "वास्तविक संख्याएँ", 4, [
            "Fundamental theorem of arithmetic", "Revisiting irrational numbers"]),
        (2, "Polynomials", "बहुपद", 4, [
            "Geometrical meaning of the zeroes of a polynomial", "Relationship between zeroes and coefficients"]),
        (3, "Pair of Linear Equations in Two Variables", "दो चर वाले रैखिक समीकरण युग्म", 5, [
            "Graphical method of solution", "Substitution method", "Elimination method"]),
        (4, "Quadratic Equations", "द्विघात समीकरण", 4, [
            "Forming and identifying quadratic equations", "Solving by factorisation",
            "Discriminant and nature of roots"]),
        (5, "Arithmetic Progressions", "समांतर श्रेणियाँ", 5, [
            "Identifying an AP and common difference", "nth term of an AP", "Sum of first n terms",
            "Word problems on AP"]),
        (6, "Triangles", "त्रिभुज", 4, [
            "Similar figures", "Similarity of triangles", "Criteria for similarity of triangles"]),
        (7, "Coordinate Geometry", "निर्देशांक ज्यामिति", 7, [
            "Distance formula", "Section formula"]),
        (8, "Introduction to Trigonometry", "त्रिकोणमिति का परिचय", 8, [
            "Trigonometric ratios", "Trigonometric ratios of some specific angles", "Trigonometric identities"]),
        (9, "Some Applications of Trigonometry", "त्रिकोणमिति के कुछ अनुप्रयोग", 5, [
            "Heights and distances"]),
        (10, "Circles", "वृत्त", 6, [
            "Tangent to a circle", "Number of tangents from a point on a circle"]),
        (11, "Areas Related to Circles", "वृत्तों से संबंधित क्षेत्रफल", 5, [
            "Areas of sector and segment of a circle"]),
        (12, "Surface Areas and Volumes", "पृष्ठीय क्षेत्रफल और आयतन", 6, [
            "Surface area of a combination of solids", "Volume of a combination of solids"]),
        (13, "Statistics", "सांख्यिकी", 13, [
            "Mean of grouped data", "Mode of grouped data", "Median of grouped data"]),
        (14, "Probability", "प्रायिकता", 4, [
            "Probability: a theoretical approach"]),
    ],
    ("Science", 10): [
        (1, "Chemical Reactions and Equations", "रासायनिक अभिक्रियाएँ एवं समीकरण", 6, [
            "Chemical equations and balancing", "Types of chemical reactions", "Oxidation and reduction",
            "Corrosion and rancidity"]),
        (2, "Acids, Bases and Salts", "अम्ल, क्षारक एवं लवण", 7, [
            "Chemical properties of acids and bases", "Strength of acids and bases (pH)", "More about salts"]),
        (3, "Metals and Non-metals", "धातु एवं अधातु", 5, [
            "Physical properties of metals and non-metals", "Chemical properties of metals and the reactivity series",
            "Ionic compounds", "Occurrence and extraction of metals", "Corrosion and its prevention"]),
        (4, "Carbon and its Compounds", "कार्बन एवं उसके यौगिक", 7, [
            "Bonding in carbon: the covalent bond", "Versatile nature of carbon",
            "Chemical properties of carbon compounds", "Ethanol and ethanoic acid", "Soaps and detergents"]),
        (5, "Life Processes", "जैव प्रक्रम", 8, [
            "Nutrition", "Respiration", "Transportation", "Excretion"]),
        (6, "Control and Coordination", "नियंत्रण एवं समन्वय", 6, [
            "Nervous system in animals", "Coordination in plants", "Hormones in animals"]),
        (7, "How do Organisms Reproduce?", "जीवों में जनन", 7, [
            "Importance of variation", "Asexual reproduction in single organisms", "Sexual reproduction in flowering plants",
            "Reproduction in human beings", "Reproductive health"]),
        (8, "Heredity", "आनुवंशिकता", 4, [
            "Accumulation of variation", "Rules for the inheritance of traits", "Sex determination"]),
        (9, "Light – Reflection and Refraction", "प्रकाश – परावर्तन तथा अपवर्तन", 8, [
            "Reflection and spherical mirrors", "Mirror formula and magnification", "Refraction and refractive index",
            "Spherical lenses and lens formula", "Power of a lens"]),
        (10, "The Human Eye and the Colourful World", "मानव नेत्र तथा रंग-बिरंगा संसार", 4, [
            "The human eye and defects of vision", "Refraction and dispersion by a prism",
            "Atmospheric refraction and scattering of light"]),
        (11, "Electricity", "विद्युत", 7, [
            "Electric current and potential difference", "Ohm's law and resistance", "Resistors in series and parallel",
            "Heating effect of electric current", "Electric power"]),
        (12, "Magnetic Effects of Electric Current", "विद्युत धारा के चुंबकीय प्रभाव", 6, [
            "Magnetic field and field lines", "Magnetic field due to a current", "Force on a current-carrying conductor",
            "Domestic electric circuits"]),
        (13, "Our Environment", "हमारा पर्यावरण", 5, [
            "Ecosystem: food chains and webs", "Ozone layer depletion", "Garbage management"]),
    ],
    ("Mathematics", 9): [
        (1, "Number Systems", "संख्या पद्धति", 8, [
            "Irrational numbers", "Real numbers and their decimal expansions", "Operations on real numbers",
            "Laws of exponents for real numbers"]),
        (2, "Polynomials", "बहुपद", 14, [
            "Degree and types of polynomials", "Zeroes of a polynomial", "Factorisation and the factor theorem",
            "Algebraic identities"]),
        (3, "Coordinate Geometry", "निर्देशांक ज्यामिति", 6, [
            "Cartesian system", "Plotting points in the plane"]),
        (4, "Linear Equations in Two Variables", "दो चरों वाले रैखिक समीकरण", 14, [
            "Linear equations", "Solution of a linear equation"]),
        (5, "Introduction to Euclid's Geometry", "यूक्लिड की ज्यामिति का परिचय", 3, [
            "Euclid's definitions, axioms and postulates"]),
        (6, "Lines and Angles", "रेखाएँ और कोण", 6, [
            "Basic terms and definitions", "Intersecting and non-intersecting lines", "Pairs of angles",
            "Lines parallel to the same line"]),
        (7, "Triangles", "त्रिभुज", 6, [
            "Congruence of triangles", "Criteria for congruence", "Properties of a triangle"]),
        (8, "Quadrilaterals", "चतुर्भुज", 6, [
            "Properties of a parallelogram", "The mid-point theorem"]),
        (9, "Circles", "वृत्त", 7, [
            "Angle subtended by a chord", "Perpendicular from the centre to a chord",
            "Equal chords and their distances from the centre", "Angle subtended by an arc", "Cyclic quadrilaterals"]),
        (10, "Heron's Formula", "हीरोन का सूत्र", 8, [
            "Area of a triangle by Heron's formula"]),
        (11, "Surface Areas and Volumes", "पृष्ठीय क्षेत्रफल और आयतन", 12, [
            "Surface area of a right circular cone", "Surface area of a sphere", "Volume of a right circular cone",
            "Volume of a sphere"]),
        (12, "Statistics", "सांख्यिकी", 10, [
            "Graphical representation of data"]),
    ],
    ("Science", 9): [
        (1, "Matter in Our Surroundings", "हमारे आस-पास के पदार्थ", 7, [
            "Physical nature of matter", "Characteristics of particles of matter", "States of matter",
            "Change of state and evaporation"]),
        (2, "Is Matter Around Us Pure?", "हमारे आस-पास के पदार्थों की शुद्धता", 6, [
            "Solutions", "Physical and chemical changes", "Elements, compounds and mixtures"]),
        (3, "Atoms and Molecules", "परमाणु एवं अणु", 9, [
            "Laws of chemical combination", "Atoms and atomic mass", "Molecules and ions",
            "Writing chemical formulae", "Molecular mass"]),
        (4, "Structure of the Atom", "परमाणु की संरचना", 8, [
            "Charged particles in matter", "Models of the atom", "Distribution of electrons and valency",
            "Atomic number, mass number and isotopes"]),
        (5, "The Fundamental Unit of Life", "जीवन की मौलिक इकाई", 12, [
            "Structural organisation of a cell", "Cell organelles", "Cell division"]),
        (6, "Tissues", "ऊतक", 14, [
            "Plant tissues", "Animal tissues"]),
        (7, "Motion", "गति", 9, [
            "Describing motion", "Speed, velocity and acceleration", "Graphical representation of motion",
            "Equations of motion", "Uniform circular motion"]),
        (8, "Force and Laws of Motion", "बल तथा गति के नियम", 7, [
            "Balanced and unbalanced forces", "First law of motion and inertia", "Second law of motion",
            "Third law of motion"]),
        (9, "Gravitation", "गुरुत्वाकर्षण", 6, [
            "Universal law of gravitation", "Free fall and the value of g", "Mass and weight",
            "Thrust, pressure and buoyancy", "Archimedes' principle"]),
        (10, "Work and Energy", "कार्य तथा ऊर्जा", 6, [
            "Scientific concept of work", "Kinetic and potential energy", "Law of conservation of energy",
            "Rate of doing work (power)"]),
        (11, "Sound", "ध्वनि", 8, [
            "Production and propagation of sound", "Characteristics of a sound wave", "Reflection of sound and echo",
            "Range of hearing and ultrasound"]),
        (12, "Improvement in Food Resources", "खाद्य संसाधनों में सुधार", 8, [
            "Improvement in crop yields", "Crop protection management", "Animal husbandry"]),
    ],
}
