/**
 * NCERT Class 5-8 Tactical Math Equation Bank (96 verified questions).
 * Non-repeating shuffled deck per class with shuffled A/B/C/D options.
 */

const RAW_BANK = {
    5: [
        { id: 'c5_01', topic: 'Multiplication', prompt: '48 × 25 = ?', options: ['1200', '1100', '1250', '1080'], answer: 0, explanation: '48 × 25 = (48 ÷ 4) × 100 = 12 × 100 = 1200.' },
        { id: 'c5_02', topic: 'Division', prompt: '936 ÷ 12 = ?', options: ['78', '76', '82', '74'], answer: 0, explanation: '12 × 70 = 840 and 12 × 8 = 96; 70 + 8 = 78.' },
        { id: 'c5_03', topic: 'Fractions', prompt: '3/4 + 1/8 = ?', options: ['7/8', '4/12', '5/8', '1/2'], answer: 0, explanation: 'Convert 3/4 to 6/8; 6/8 + 1/8 = 7/8.' },
        { id: 'c5_04', topic: 'Fractions', prompt: '2/5 of 150 km = ?', options: ['60 km', '50 km', '75 km', '45 km'], answer: 0, explanation: '150 ÷ 5 = 30, and 30 × 2 = 60 km.' },
        { id: 'c5_05', topic: 'Decimals', prompt: '14.75 + 5.25 = ?', options: ['20.00', '19.90', '20.50', '19.00'], answer: 0, explanation: '0.75 + 0.25 = 1.00, so 14 + 5 + 1 = 20.00.' },
        { id: 'c5_06', topic: 'Decimals', prompt: '12.6 − 4.8 = ?', options: ['7.8', '8.2', '7.6', '8.8'], answer: 0, explanation: '12.6 − 4.0 = 8.6; 8.6 − 0.8 = 7.8.' },
        { id: 'c5_07', topic: 'Perimeter', prompt: 'Perimeter of a rectangle of 18 m × 12 m?', options: ['60 m', '30 m', '216 m', '48 m'], answer: 0, explanation: 'Perimeter = 2 × (18 + 12) = 2 × 30 = 60 m.' },
        { id: 'c5_08', topic: 'Area', prompt: 'Area of a square with side 13 cm?', options: ['169 cm²', '52 cm²', '156 cm²', '144 cm²'], answer: 0, explanation: 'Area of a square = side × side = 13 × 13 = 169 cm².' },
        { id: 'c5_09', topic: 'HCF', prompt: 'Find the HCF of 24 and 36.', options: ['12', '6', '18', '8'], answer: 0, explanation: '12 is the greatest number that divides both 24 and 36.' },
        { id: 'c5_10', topic: 'LCM', prompt: 'Find the LCM of 6, 8, and 12.', options: ['24', '48', '12', '36'], answer: 0, explanation: '24 is the smallest multiple shared by 6, 8, and 12.' },
        { id: 'c5_11', topic: 'Speed & Distance', prompt: 'A jet flies 450 km in 3 hours. Speed = ?', options: ['150 km/h', '135 km/h', '160 km/h', '120 km/h'], answer: 0, explanation: 'Speed = Distance ÷ Time = 450 ÷ 3 = 150 km/h.' },
        { id: 'c5_12', topic: 'Time', prompt: 'How many minutes are in 3.5 hours?', options: ['210 min', '180 min', '195 min', '240 min'], answer: 0, explanation: '3 × 60 = 180 min plus 30 min = 210 min.' },
        { id: 'c5_13', topic: 'Angles', prompt: 'What angle is half of a straight angle (180°)?', options: ['90°', '45°', '60°', '120°'], answer: 0, explanation: 'Half of 180° is 90° (a right angle).' },
        { id: 'c5_14', topic: 'Place Value', prompt: 'Place value of 7 in 5,74,820?', options: ['70,000', '7,000', '7,00,000', '700'], answer: 0, explanation: '7 is in the ten-thousands place: 7 × 10,000 = 70,000.' },
        { id: 'c5_15', topic: 'Patterns', prompt: 'Next number: 7, 14, 28, 56, ___?', options: ['112', '84', '98', '104'], answer: 0, explanation: 'Each term doubles: 56 × 2 = 112.' },
        { id: 'c5_16', topic: 'Mixed Arithmetic', prompt: '120 + (45 ÷ 5) × 3 = ?', options: ['147', '153', '135', '129'], answer: 0, explanation: 'BODMAS: 45 ÷ 5 = 9, 9 × 3 = 27, 120 + 27 = 147.' },
        { id: 'c5_17', topic: 'Factors', prompt: 'Which number is a factor of both 45 and 60?', options: ['15', '9', '12', '20'], answer: 0, explanation: '45 = 15 × 3 and 60 = 15 × 4.' },
        { id: 'c5_18', topic: 'Money', prompt: '16 fuel cells cost ₹960. Cost of 5 cells?', options: ['₹300', '₹280', '₹320', '₹250'], answer: 0, explanation: '1 cell = 960 ÷ 16 = ₹60; 5 × 60 = ₹300.' },
        { id: 'c5_19', topic: 'Roman Numerals', prompt: 'Value of Roman numeral XCVII?', options: ['97', '107', '87', '92'], answer: 0, explanation: 'XC = 90 and VII = 7, so XCVII = 97.' },
        { id: 'c5_20', topic: 'Measurement', prompt: '4.25 kg in grams = ?', options: ['4250 g', '425 g', '4025 g', '42500 g'], answer: 0, explanation: '1 kg = 1000 g; 4.25 × 1000 = 4250 g.' },
        { id: 'c5_21', topic: 'Decimals', prompt: '0.6 × 0.4 = ?', options: ['0.24', '2.4', '0.024', '0.10'], answer: 0, explanation: '6 × 4 = 24 with two decimal places → 0.24.' },
        { id: 'c5_22', topic: 'Fractions', prompt: '5/6 − 1/3 = ?', options: ['1/2', '2/3', '1/3', '4/6'], answer: 0, explanation: '1/3 = 2/6; 5/6 − 2/6 = 3/6 = 1/2.' },
        { id: 'c5_23', topic: 'Area', prompt: 'A hangar bay is 24 m × 15 m. Area = ?', options: ['360 m²', '78 m²', '340 m²', '380 m²'], answer: 0, explanation: 'Area = 24 × 15 = 360 m².' },
        { id: 'c5_24', topic: 'Average', prompt: 'Average of 18, 22, 26, and 34?', options: ['25', '24', '26', '28'], answer: 0, explanation: 'Sum = 100; 100 ÷ 4 = 25.' },
    ],
    6: [
        { id: 'c6_01', topic: 'Integers', prompt: '(-18) + (+29) − (-7) = ?', options: ['18', '4', '11', '-18'], answer: 0, explanation: '-18 + 29 = 11; 11 − (-7) = 11 + 7 = 18.' },
        { id: 'c6_02', topic: 'Algebra', prompt: 'Solve for x: 4x + 7 = 35', options: ['7', '6', '8', '9'], answer: 0, explanation: '4x = 35 − 7 = 28, so x = 28 ÷ 4 = 7.' },
        { id: 'c6_03', topic: 'Ratio', prompt: 'Simplify the ratio 42 : 63', options: ['2 : 3', '3 : 4', '6 : 7', '4 : 9'], answer: 0, explanation: 'Divide both by HCF 21: 42÷21 = 2, 63÷21 = 3.' },
        { id: 'c6_04', topic: 'Proportion', prompt: 'If 8 : 12 :: x : 30, find x.', options: ['20', '18', '24', '16'], answer: 0, explanation: '12x = 8 × 30 = 240, so x = 20.' },
        { id: 'c6_05', topic: 'Prime Numbers', prompt: 'Sum of all prime numbers between 10 and 20?', options: ['60', '58', '49', '62'], answer: 0, explanation: 'Primes are 11, 13, 17, 19; 11+13+17+19 = 60.' },
        { id: 'c6_06', topic: 'HCF & LCM', prompt: 'HCF of two numbers is 6 and LCM is 72. If one is 18, find the other.', options: ['24', '12', '36', '16'], answer: 0, explanation: 'Product = HCF × LCM = 432; 432 ÷ 18 = 24.' },
        { id: 'c6_07', topic: 'Fractions', prompt: '2 1/3 + 1 5/6 = ?', options: ['4 1/6', '3 5/6', '4 1/3', '3 2/3'], answer: 0, explanation: '7/3 + 11/6 = 14/6 + 11/6 = 25/6 = 4 1/6.' },
        { id: 'c6_08', topic: 'Decimals', prompt: '7.5 ÷ 0.25 = ?', options: ['30', '3', '300', '25'], answer: 0, explanation: '7.5 ÷ 0.25 = 750 ÷ 25 = 30.' },
        { id: 'c6_09', topic: 'Geometry', prompt: 'Supplement of a 112° angle = ?', options: ['68°', '78°', '58°', '22°'], answer: 0, explanation: 'Supplementary angles sum to 180°: 180 − 112 = 68°.' },
        { id: 'c6_10', topic: 'Triangles', prompt: 'A triangle has angles 55° and 65°. Third angle = ?', options: ['60°', '70°', '50°', '80°'], answer: 0, explanation: '180° − (55° + 65°) = 180° − 120° = 60°.' },
        { id: 'c6_11', topic: 'Perimeter', prompt: 'Side of a regular pentagon with perimeter 85 cm?', options: ['17 cm', '15 cm', '19 cm', '21 cm'], answer: 0, explanation: 'Pentagon has 5 equal sides: 85 ÷ 5 = 17 cm.' },
        { id: 'c6_12', topic: 'Area', prompt: 'Area of a right triangle with base 14 cm & height 9 cm?', options: ['63 cm²', '126 cm²', '46 cm²', '54 cm²'], answer: 0, explanation: 'Area = 1/2 × 14 × 9 = 63 cm².' },
        { id: 'c6_13', topic: 'Algebra', prompt: 'If y = 5, evaluate 3y² − 4y + 2.', options: ['57', '55', '62', '47'], answer: 0, explanation: '3(25) − 4(5) + 2 = 75 − 20 + 2 = 57.' },
        { id: 'c6_14', topic: 'Unitary Method', prompt: 'A squad burns 42 L fuel in 6 minutes. How much in 15 min?', options: ['105 L', '98 L', '112 L', '90 L'], answer: 0, explanation: '7 L/min × 15 min = 105 L.' },
        { id: 'c6_15', topic: 'Divisibility', prompt: 'Which digit * makes 47*8 divisible by 9?', options: ['8', '6', '5', '9'], answer: 0, explanation: '4 + 7 + 8 = 19; nearest multiple of 9 is 27, so * = 8.' },
        { id: 'c6_16', topic: 'Integers', prompt: 'Temperature drops from +8°C to -11°C. Total drop = ?', options: ['19°C', '3°C', '17°C', '11°C'], answer: 0, explanation: '8 − (-11) = 8 + 11 = 19°C.' },
        { id: 'c6_17', topic: 'Fractions', prompt: '(4/9) ÷ (8/27) = ?', options: ['3/2', '2/3', '32/243', '4/3'], answer: 0, explanation: '(4/9) × (27/8) = 108/72 = 3/2.' },
        { id: 'c6_18', topic: 'Symmetry', prompt: 'How many lines of symmetry does an equilateral triangle have?', options: ['3', '1', '2', '6'], answer: 0, explanation: 'An equilateral triangle has 3 equal sides and 3 lines of symmetry.' },
        { id: 'c6_19', topic: 'Data Handling', prompt: 'Find the median of: 14, 9, 22, 17, 11.', options: ['14', '17', '11', '14.6'], answer: 0, explanation: 'Sorted: 9, 11, 14, 17, 22 → middle value is 14.' },
        { id: 'c6_20', topic: 'Decimals', prompt: 'Convert 17/20 into a decimal.', options: ['0.85', '0.75', '0.82', '0.90'], answer: 0, explanation: '17/20 = 85/100 = 0.85.' },
        { id: 'c6_21', topic: 'Algebra', prompt: 'Solve: 5m − 9 = 26', options: ['7', '6', '5', '8'], answer: 0, explanation: '5m = 35 → m = 7.' },
        { id: 'c6_22', topic: 'Ratio', prompt: 'Share ₹560 between A and B in ratio 3 : 5. B gets?', options: ['₹350', '₹210', '₹320', '₹400'], answer: 0, explanation: '8 parts = ₹560 → 1 part = ₹70 → B = 5 × 70 = ₹350.' },
        { id: 'c6_23', topic: 'Geometry', prompt: 'Complement of a 37° angle = ?', options: ['53°', '143°', '63°', '43°'], answer: 0, explanation: 'Complementary angles sum to 90°: 90 − 37 = 53°.' },
        { id: 'c6_24', topic: 'Mixed', prompt: '(-4) × (-5) × (-3) = ?', options: ['-60', '60', '-20', '20'], answer: 0, explanation: '(-4)×(-5) = +20; 20 × (-3) = -60.' },
    ],
    7: [
        { id: 'c7_01', topic: 'Linear Equations', prompt: 'Solve: 3(x − 4) + 5 = 26', options: ['11', '9', '10', '12'], answer: 0, explanation: '3(x − 4) = 21 → x − 4 = 7 → x = 11.' },
        { id: 'c7_02', topic: 'Percentages', prompt: 'What is 35% of 240?', options: ['84', '72', '96', '80'], answer: 0, explanation: '10% = 24, 30% = 72, 5% = 12 → 72 + 12 = 84.' },
        { id: 'c7_03', topic: 'Profit & Loss', prompt: 'Bought at ₹800, sold at ₹920. Profit % = ?', options: ['15%', '12%', '18%', '20%'], answer: 0, explanation: 'Profit = ₹120; (120 / 800) × 100 = 15%.' },
        { id: 'c7_04', topic: 'Simple Interest', prompt: 'SI on ₹2,500 at 8% p.a. for 3 years?', options: ['₹600', '₹550', '₹650', '₹750'], answer: 0, explanation: 'SI = (2500 × 8 × 3) / 100 = ₹600.' },
        { id: 'c7_05', topic: 'Exponents', prompt: 'Simplify: (2³ × 2⁴) ÷ 2⁵', options: ['4', '8', '2', '16'], answer: 0, explanation: '2^(3+4-5) = 2² = 4.' },
        { id: 'c7_06', topic: 'Exponents', prompt: 'Evaluate: (3⁰ + 5⁰) × 4²', options: ['32', '16', '0', '64'], answer: 0, explanation: 'Anything⁰ = 1, so (1 + 1) × 16 = 32.' },
        { id: 'c7_07', topic: 'Triangles', prompt: 'Angles of a triangle are 2x, 3x, 4x. Largest angle = ?', options: ['80°', '60°', '90°', '100°'], answer: 0, explanation: '9x = 180° → x = 20° → 4x = 80°.' },
        { id: 'c7_08', topic: 'Exterior Angle', prompt: 'Exterior angle is 125°, one opposite interior angle is 58°. Other = ?', options: ['67°', '55°', '77°', '62°'], answer: 0, explanation: 'Exterior angle = sum of opposite interiors: 125 − 58 = 67°.' },
        { id: 'c7_09', topic: 'Pythagoras', prompt: 'Right triangle legs are 9 cm and 12 cm. Hypotenuse = ?', options: ['15 cm', '14 cm', '18 cm', '16 cm'], answer: 0, explanation: '√(9² + 12²) = √(81 + 144) = √225 = 15 cm.' },
        { id: 'c7_10', topic: 'Speed Conversion', prompt: 'Convert 108 km/h into m/s.', options: ['30 m/s', '25 m/s', '36 m/s', '20 m/s'], answer: 0, explanation: 'Multiply by 5/18: 108 × (5/18) = 6 × 5 = 30 m/s.' },
        { id: 'c7_11', topic: 'Rational Numbers', prompt: '(-5/6) + (3/4) = ?', options: ['-1/12', '1/12', '-2/10', '-7/12'], answer: 0, explanation: '-10/12 + 9/12 = -1/12.' },
        { id: 'c7_12', topic: 'Algebra', prompt: 'Subtract (2a − 3b) from (5a + b).', options: ['3a + 4b', '3a − 2b', '7a − 2b', '3a − 4b'], answer: 0, explanation: '(5a + b) − (2a − 3b) = 5a − 2a + b + 3b = 3a + 4b.' },
        { id: 'c7_13', topic: 'Circle', prompt: 'Circumference of a circle with radius 14 cm (π = 22/7)?', options: ['88 cm', '44 cm', '176 cm', '616 cm'], answer: 0, explanation: 'C = 2 × (22/7) × 14 = 88 cm.' },
        { id: 'c7_14', topic: 'Circle Area', prompt: 'Area of a circle with radius 7 cm (π = 22/7)?', options: ['154 cm²', '44 cm²', '308 cm²', '77 cm²'], answer: 0, explanation: 'Area = (22/7) × 7 × 7 = 154 cm².' },
        { id: 'c7_15', topic: 'Percentages', prompt: 'A price rises from ₹400 to ₹500. Increase % = ?', options: ['25%', '20%', '15%', '30%'], answer: 0, explanation: '(100 / 400) × 100 = 25%.' },
        { id: 'c7_16', topic: 'Integers', prompt: '(-12) × 7 + (-12) × 3 = ?', options: ['-120', '120', '-48', '-84'], answer: 0, explanation: 'Distributive law: (-12) × (7 + 3) = -12 × 10 = -120.' },
        { id: 'c7_17', topic: 'Ratio', prompt: 'If 45% of a number is 90, what is the number?', options: ['200', '180', '220', '150'], answer: 0, explanation: '0.45n = 90 → n = 90 ÷ 0.45 = 200.' },
        { id: 'c7_18', topic: 'Mean', prompt: 'Mean of 5 scores is 82. Sum of all 5 scores = ?', options: ['410', '400', '420', '390'], answer: 0, explanation: 'Sum = Mean × Count = 82 × 5 = 410.' },
        { id: 'c7_19', topic: 'Parallelogram', prompt: 'Parallelogram area is 168 cm² and base is 14 cm. Height = ?', options: ['12 cm', '14 cm', '11 cm', '16 cm'], answer: 0, explanation: 'Height = Area ÷ Base = 168 ÷ 14 = 12 cm.' },
        { id: 'c7_20', topic: 'Linear Equations', prompt: 'Solve: (x/3) + 5 = 11', options: ['18', '16', '21', '12'], answer: 0, explanation: 'x/3 = 6 → x = 18.' },
        { id: 'c7_21', topic: 'Parallel Lines', prompt: 'Two co-interior angles are (3x)° and (2x + 30)°. Find x.', options: ['30', '25', '36', '18'], answer: 0, explanation: '3x + 2x + 30 = 180 → 5x = 150 → x = 30.' },
        { id: 'c7_22', topic: 'Rational Numbers', prompt: 'Product of (-4/15) and (-5/8) = ?', options: ['1/6', '-1/6', '1/3', '2/5'], answer: 0, explanation: '20 / 120 = 1/6 (negative × negative = positive).' },
        { id: 'c7_23', topic: 'Percentages', prompt: 'After 20% discount, a radar costs ₹640. Original price?', options: ['₹800', '₹768', '₹780', '₹820'], answer: 0, explanation: '80% = ₹640 → 100% = 640 ÷ 0.8 = ₹800.' },
        { id: 'c7_24', topic: 'Exponents', prompt: 'Express 64 × 25 in exponent form using prime bases.', options: ['2⁶ × 5²', '2⁵ × 5²', '2⁶ × 5³', '4³ × 5²'], answer: 0, explanation: '64 = 2⁶ and 25 = 5².' },
    ],
    8: [
        { id: 'c8_01', topic: 'Linear Equations', prompt: 'Solve: 5x − 7 = 2x + 14', options: ['7', '6', '8', '5'], answer: 0, explanation: '3x = 21 → x = 7.' },
        { id: 'c8_02', topic: 'Identities', prompt: 'Evaluate using identity: 103² − 97²', options: ['1200', '1000', '1100', '1240'], answer: 0, explanation: 'a² − b² = (a+b)(a−b) = 200 × 6 = 1200.' },
        { id: 'c8_03', topic: 'Identities', prompt: 'If x + 1/x = 5, find x² + 1/x².', options: ['23', '25', '27', '21'], answer: 0, explanation: '(x + 1/x)² = x² + 2 + 1/x² = 25 → 25 − 2 = 23.' },
        { id: 'c8_04', topic: 'Exponents', prompt: 'Evaluate: (2⁻¹ + 4⁻¹)⁻¹', options: ['4/3', '3/4', '6', '1/6'], answer: 0, explanation: '1/2 + 1/4 = 3/4; reciprocal = 4/3.' },
        { id: 'c8_05', topic: 'Squares & Roots', prompt: '√(144 + 25 × 5 + 20) = ?', options: ['17', '15', '19', '13'], answer: 0, explanation: '144 + 125 + 20 = 289, and √289 = 17.' },
        { id: 'c8_06', topic: 'Cube Roots', prompt: 'Find the cube root of 13824 ÷ 8.', options: ['12', '14', '16', '10'], answer: 0, explanation: '13824 ÷ 8 = 1728, and 12³ = 1728.' },
        { id: 'c8_07', topic: 'Polygons', prompt: 'Sum of interior angles of a regular octagon (8 sides)?', options: ['1080°', '900°', '1260°', '720°'], answer: 0, explanation: '(n − 2) × 180° = 6 × 180° = 1080°.' },
        { id: 'c8_08', topic: 'Polygons', prompt: 'Each exterior angle of a regular polygon is 36°. Number of sides?', options: ['10', '9', '12', '8'], answer: 0, explanation: '360° ÷ 36° = 10 sides.' },
        { id: 'c8_09', topic: 'Compound Interest', prompt: 'CI on ₹10,000 at 10% p.a. for 2 years?', options: ['₹2,100', '₹2,000', '₹2,200', '₹1,900'], answer: 0, explanation: 'Amount = 10000 × 1.1² = ₹12,100 → CI = ₹2,100.' },
        { id: 'c8_10', topic: 'Inverse Proportion', prompt: '12 technicians prep a jet in 10 hours. How long for 15 technicians?', options: ['8 hours', '12.5 hours', '7.5 hours', '9 hours'], answer: 0, explanation: '12 × 10 = 15 × t → t = 120 ÷ 15 = 8 hours.' },
        { id: 'c8_11', topic: 'Mensuration', prompt: 'Volume of a cylinder: radius 7 cm, height 10 cm (π = 22/7)?', options: ['1540 cm³', '440 cm³', '770 cm³', '3080 cm³'], answer: 0, explanation: 'V = πr²h = (22/7) × 49 × 10 = 1540 cm³.' },
        { id: 'c8_12', topic: 'Mensuration', prompt: 'Total surface area of a cube with edge 6 cm?', options: ['216 cm²', '144 cm²', '180 cm²', '36 cm²'], answer: 0, explanation: 'TSA = 6a² = 6 × 36 = 216 cm².' },
        { id: 'c8_13', topic: 'Factorisation', prompt: 'Factorise: x² − 9x + 20', options: ['(x − 4)(x − 5)', '(x + 4)(x − 5)', '(x − 2)(x − 10)', '(x + 4)(x + 5)'], answer: 0, explanation: '-4 + -5 = -9 and (-4)(-5) = +20.' },
        { id: 'c8_14', topic: 'Linear Equations', prompt: 'Solve: (2x − 1)/3 = (x + 2)/2', options: ['8', '6', '5', '4'], answer: 0, explanation: '2(2x − 1) = 3(x + 2) → 4x − 2 = 3x + 6 → x = 8.' },
        { id: 'c8_15', topic: 'Probability', prompt: 'Probability of drawing a vowel from the word "AETHER"?', options: ['1/2', '1/3', '2/3', '1/6'], answer: 0, explanation: 'Vowels in A-E-T-H-E-R: A, E, E (3 of 6) = 1/2.' },
        { id: 'c8_16', topic: 'Successive Discount', prompt: 'Successive discounts of 20% and 10% equal a single discount of?', options: ['28%', '30%', '26%', '25%'], answer: 0, explanation: '100 → 80 → 72, so total discount = 28%.' },
        { id: 'c8_17', topic: 'Pythagorean Triplet', prompt: 'Which of these is a Pythagorean triplet?', options: ['8, 15, 17', '7, 12, 14', '6, 9, 11', '9, 12, 16'], answer: 0, explanation: '8² + 15² = 64 + 225 = 289 = 17².' },
        { id: 'c8_18', topic: 'Rhombus Area', prompt: 'Area of a rhombus with diagonals 16 cm and 12 cm?', options: ['96 cm²', '192 cm²', '48 cm²', '112 cm²'], answer: 0, explanation: 'Area = 1/2 × d₁ × d₂ = 1/2 × 16 × 12 = 96 cm².' },
        { id: 'c8_19', topic: 'Direct Variation', prompt: 'A fighter covers 240 km in 12 minutes. Distance in 35 minutes?', options: ['700 km', '650 km', '720 km', '600 km'], answer: 0, explanation: '20 km/min × 35 min = 700 km.' },
        { id: 'c8_20', topic: 'Algebra', prompt: 'Simplify: (3a + 4b)² − (3a − 4b)²', options: ['48ab', '24ab', '18a² + 32b²', '12ab'], answer: 0, explanation: '(x+y)² − (x−y)² = 4xy = 4(3a)(4b) = 48ab.' },
        { id: 'c8_21', topic: 'Exponents', prompt: 'Find m if 5^(2m + 1) ÷ 25 = 125.', options: ['2', '3', '1', '4'], answer: 0, explanation: '5^(2m + 1 − 2) = 5³ → 2m − 1 = 3 → m = 2.' },
        { id: 'c8_22', topic: 'Trapezium', prompt: 'Trapezium parallel sides are 14 cm & 10 cm, height 8 cm. Area = ?', options: ['96 cm²', '192 cm²', '88 cm²', '112 cm²'], answer: 0, explanation: 'Area = 1/2 × (14 + 10) × 8 = 12 × 8 = 96 cm².' },
        { id: 'c8_23', topic: 'Speed & Time', prompt: 'At 720 km/h, how far does an interceptor travel in 45 seconds?', options: ['9 km', '12 km', '6 km', '10 km'], answer: 0, explanation: '720 km/h = 200 m/s; 200 × 45 = 9000 m = 9 km.' },
        { id: 'c8_24', topic: 'GST / Tax', prompt: 'Drone costs ₹5,000 + 18% GST. Final bill = ?', options: ['₹5,900', '₹5,800', '₹5,180', '₹6,000'], answer: 0, explanation: '18% of 5000 = ₹900 → 5000 + 900 = ₹5,900.' },
    ],
};

function shuffleArray(arr) {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = out[i];
        out[i] = out[j];
        out[j] = tmp;
    }
    return out;
}

export class MathSession {
    constructor(difficultyClass = 6) {
        this.difficultyClass = RAW_BANK[difficultyClass] ? difficultyClass : 6;
        this.decks = {};
        this.resetStats();
    }

    setClass(cls) {
        this.difficultyClass = RAW_BANK[cls] ? Number(cls) : 6;
    }

    resetStats() {
        this.asked = 0;
        this.correct = 0;
        this.streak = 0;
        this.maxStreak = 0;
        this.mathPoints = 0;
    }

    nextQuestion() {
        const cls = this.difficultyClass;
        if (!this.decks[cls] || this.decks[cls].length === 0) {
            this.decks[cls] = shuffleArray(RAW_BANK[cls]);
        }
        const q = this.decks[cls].pop();
        const tagged = q.options.map((text, idx) => ({
            text,
            isCorrect: idx === q.answer,
        }));
        const shuffled = shuffleArray(tagged);
        const answerIndex = shuffled.findIndex((o) => o.isCorrect);

        return {
            id: q.id,
            cls,
            topic: q.topic,
            prompt: q.prompt,
            options: shuffled.map((o) => o.text),
            answerIndex,
            answerText: q.options[q.answer],
            explanation: q.explanation,
        };
    }

    recordResult(isCorrect, timeLeftSec = 0) {
        this.asked += 1;
        if (!isCorrect) {
            this.streak = 0;
            return { pointsAwarded: 0, streak: 0 };
        }
        this.correct += 1;
        this.streak += 1;
        if (this.streak > this.maxStreak) this.maxStreak = this.streak;
        const speedBonus = Math.round(Math.max(0, Math.min(100, (timeLeftSec / 15) * 100)));
        const streakBonus = (this.streak - 1) * 50;
        const pts = 250 + speedBonus + streakBonus;
        this.mathPoints += pts;
        return { pointsAwarded: pts, speedBonus, streakBonus, streak: this.streak };
    }

    getAccuracyPct() {
        if (this.asked === 0) return 0;
        return Math.round((this.correct / this.asked) * 1000) / 10;
    }
}

export { RAW_BANK };
