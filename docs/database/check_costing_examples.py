"""Executable arithmetic acceptance examples, NOT the application costing engine.
No database, I/O, integration, rates, tax decisions or real financial records."""
from fractions import Fraction
import unittest

def allocate(amount, weights):
    if type(amount) is not int or amount < 0 or not weights or any(type(v) is not int or v < 0 for v in weights.values()) or sum(weights.values()) == 0:
        raise ValueError("invalid expense/basis")
    denominator=sum(weights.values())
    exact={k: Fraction(amount*v,denominator) for k,v in weights.items()}
    result={k: x.numerator//x.denominator for k,x in exact.items()}
    residual=amount-sum(result.values())
    for k in sorted(exact,key=lambda k:(-(exact[k]-result[k]),k))[:residual]:
        result[k]+=1
    return result

def ceil_fraction(value):
    return -(-value.numerator//value.denominator)

def price(base, method, value):
    if type(base) is not int or base < 0 or type(value) is not int or value < 0:
        raise ValueError("invalid pricing")
    if method=='markup': return ceil_fraction(Fraction(base*(10000+value),10000))
    if method=='margin' and value<10000: return ceil_fraction(Fraction(base*10000,10000-value))
    if method=='fixed-profit': return base+value
    if method=='manual': return value
    raise ValueError("invalid pricing method/target")

def earning(unit, quantity):
    if type(unit) is not int or unit < 0 or type(quantity) is not int or quantity<=0:
        raise ValueError("invalid supplier terms")
    return unit*quantity

class Examples(unittest.TestCase):
    def test_residual_exact(self):
        self.assertEqual(allocate(100,{'b':1,'a':1,'c':1}),{'a':34,'b':33,'c':33})
    def test_basis_quantity_weight_volume_value(self):
        for w in [{'a':2,'b':3},{'a':250,'b':750},{'a':5000,'b':15000},{'a':300,'b':100}]:
            self.assertEqual(sum(allocate(1007,w).values()),1007)
    def test_invalid_basis(self):
        for w in [{},{'a':0},{'a':1,'b':-1}]:
            with self.assertRaises(ValueError): allocate(300,w)
    def test_recoverable_separate(self):
        self.assertEqual(sum(allocate(1000-250,{'a':1,'b':2}).values()),750)
    def test_estimate_actual_delta(self):
        self.assertEqual(sum(allocate(1001,{'a':1,'b':2}).values())-sum(allocate(900,{'a':1,'b':2}).values()),101)
    def test_markup_and_margin_distinct(self):
        self.assertEqual(price(2000,'markup',2500),2500)
        self.assertEqual(price(2000,'margin',2500),2667)
    def test_invalid_margin(self):
        with self.assertRaises(ValueError): price(2000,'margin',10000)
    def test_fixed_and_manual(self):
        self.assertEqual(price(2000,'fixed-profit',300),2300)
        self.assertLess(price(2000,'manual',1900),2000) # policy must reject or independently approve
    def test_supplier_earning_independent_of_sale_price(self):
        self.assertNotEqual(price(2000,'markup',2500),price(2000,'margin',2500))
        self.assertEqual(earning(900,3),2700)
    def test_fx_example_rational(self):
        self.assertEqual(ceil_fraction(Fraction(3001*1,3)),1001)
    def test_partial_quantity_cost_conservation(self):
        self.assertEqual(allocate(100,{'unit1':1,'unit2':1,'unit3':1}),{'unit1':34,'unit2':33,'unit3':33})
    def test_empty_and_negative(self):
        with self.assertRaises(ValueError): earning(900,0)
        with self.assertRaises(ValueError): allocate(-1,{'a':1})

if __name__=='__main__': unittest.main(verbosity=2)
