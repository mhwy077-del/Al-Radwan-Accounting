import { useEffect, useMemo, useState } from 'react'
import {
  LayoutDashboard, ShoppingCart, Package, Wallet, TrendingUp, TrendingDown,
  Users, Truck, ClipboardList, FileText, Settings, Search, Bell, Plus,
  ChevronDown, Menu, X, ArrowUpLeft, ArrowDownLeft, Boxes, Receipt,
  Banknote, CalendarDays, MoreHorizontal, Sparkles, CakeSlice, LogOut,
  CircleHelp, Barcode, Calculator, ChartNoAxesCombined, Trash2, Printer
} from 'lucide-react'

type Section = 'الرئيسية' | 'نقطة البيع' | 'الأصناف' | 'المبيعات' | 'المشتريات' | 'المخزون' | 'المصروفات' | 'الإيرادات' | 'الموظفون والرواتب' | 'الموردون' | 'كشف الحساب' | 'التقارير' | 'الإعدادات'

const navigation: { label: Section; icon: typeof LayoutDashboard; group: string }[] = [
  { label: 'الرئيسية', icon: LayoutDashboard, group: 'عام' },
  { label: 'نقطة البيع', icon: ShoppingCart, group: 'العمليات' },
  { label: 'الأصناف', icon: Package, group: 'العمليات' },
  { label: 'المبيعات', icon: Receipt, group: 'العمليات' },
  { label: 'المشتريات', icon: Truck, group: 'العمليات' },
  { label: 'المخزون', icon: Boxes, group: 'العمليات' },
  { label: 'المصروفات', icon: TrendingDown, group: 'المالية' },
  { label: 'الإيرادات', icon: TrendingUp, group: 'المالية' },
  { label: 'الموظفون والرواتب', icon: Users, group: 'المالية' },
  { label: 'الموردون', icon: Users, group: 'المالية' },
  { label: 'كشف الحساب', icon: FileText, group: 'التقارير' },
  { label: 'التقارير', icon: ChartNoAxesCombined, group: 'التقارير' },
  { label: 'الإعدادات', icon: Settings, group: 'النظام' },
]

const money = (n: number) => new Intl.NumberFormat('en-JO', { style: 'currency', currency: 'JOD', maximumFractionDigits: 3 }).format(n)
const jordanToday = () => {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Amman', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date())
  const part = (type: string) => parts.find(item => item.type === type)?.value || ''
  return part('year') + '-' + part('month') + '-' + part('day')
}

function App() {
  const [active, setActive] = useState<Section>('الرئيسية')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [showQuick, setShowQuick] = useState(false)
  const [items, setItems] = useState<{id:string;code:string;name:string;unit:string;price:number}[]>([])
  const [itemsLoading, setItemsLoading] = useState(true)
  const [newItem, setNewItem] = useState({ code: '', name: '', unit: 'كيلو', price: '' })
  const [productEditId, setProductEditId] = useState('')
  const [notice, setNotice] = useState('')
  const [expenses, setExpenses] = useState<{id:string;expenseNo:string;category:string;description:string;amount:number;paymentMethod:string;createdAt:string}[]>([])
  const [expensesLoading, setExpensesLoading] = useState(true)
  const [incomeEntries, setIncomeEntries] = useState<{id:string;incomeNo:string;category:string;description:string;amount:number;paymentMethod:string;createdAt:string}[]>([])
  const [incomeLoading, setIncomeLoading] = useState(true)
  const [employees, setEmployees] = useState<{id:string;name:string;phone:string|null;monthlySalary:number;isActive:boolean;withdrawals:number;paid:number;remaining:number}[]>([])
  const [employeesLoading, setEmployeesLoading] = useState(true)
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [payrollMonth, setPayrollMonth] = useState(new Date(Date.now()+3*60*60*1000).toISOString().slice(0,7))
  const [employeeTransactions, setEmployeeTransactions] = useState<{id:string;period:string;type:string;amount:number;paymentMethod:string;notes:string|null;createdAt:string}[]>([])
  const [newEmployee, setNewEmployee] = useState({name:'',phone:'',monthlySalary:''})
  const [newWithdrawal, setNewWithdrawal] = useState({amount:'',notes:''})
  const [payrollSaving, setPayrollSaving] = useState(false)
  const [newIncome, setNewIncome] = useState({ category: 'إيراد آخر', description: '', amount: '', paymentMethod: 'cash' })
  const [newExpense, setNewExpense] = useState({ category: 'تشغيل', description: '', amount: '', paymentMethod: 'cash' })
  const [sales, setSales] = useState<{id:string;invoiceNo:string;subtotal:number;discount:number;total:number;paid:number;due:number;paymentMethod:string;status:string;createdAt:string}[]>([])
  const [salesLoading, setSalesLoading] = useState(true)
  const [cart, setCart] = useState<{productId:string;name:string;unit:string;price:number;quantity:number}[]>([])
  const [selectedProductId, setSelectedProductId] = useState('')
  const [cartQuantity, setCartQuantity] = useState('1')
  const [saleDiscount, setSaleDiscount] = useState('0')
  const [salePaid, setSalePaid] = useState('')
  const [salePaymentMethod, setSalePaymentMethod] = useState('cash')
  const [saleSaving, setSaleSaving] = useState(false)
  const [branchSales, setBranchSales] = useState<{id:string;branch:string;date:string;cash:number;card:number;bank:number;total:number;createdAt:string;updatedAt:string}[]>([])
  const [branchSalesLoading, setBranchSalesLoading] = useState(true)
  const [branchSalesDate, setBranchSalesDate] = useState(jordanToday())
  const [branchSalesAmounts, setBranchSalesAmounts] = useState({
    'أبو علندا': { cash: '', card: '', bank: '' },
    'العبدلي': { cash: '', card: '', bank: '' },
  })
  const [branchSalesSaving, setBranchSalesSaving] = useState<string | null>(null)

  const [purchases, setPurchases] = useState<{id:string;invoiceNo:string;supplierName:string;subtotal:number;total:number;paid:number;due:number;paymentMethod:string;createdAt:string;items:{productId:string;name:string;quantity:number;unitCost:number;lineTotal:number}[]}[]>([])
  const [purchasesLoading, setPurchasesLoading] = useState(true)
  const [purchaseSupplier, setPurchaseSupplier] = useState('')
  const [purchaseCart, setPurchaseCart] = useState<{materialName:string;unit:string;quantity:number;lineTotal:number}[]>([])
  const [purchaseMaterialName, setPurchaseMaterialName] = useState('')
  const [purchaseUnit, setPurchaseUnit] = useState('كيلو')
  const [purchaseQuantity, setPurchaseQuantity] = useState('1')
  const [purchaseLineTotal, setPurchaseLineTotal] = useState('')
  const [purchasePaid, setPurchasePaid] = useState('')
  const [purchasePaymentMethod, setPurchasePaymentMethod] = useState('cash')
  const [purchaseSaving, setPurchaseSaving] = useState(false)
  const [inventory, setInventory] = useState<{id:string;name:string;unit:string;costPrice:number;stock:number;purchased?:number;consumed?:number;lowStock:number;low:boolean}[]>([])
  const [inventoryLoading, setInventoryLoading] = useState(true)
  const [stocktakeMaterialId, setStocktakeMaterialId] = useState('')
  const [stocktakeActual, setStocktakeActual] = useState('')
  const [stocktakeSaving, setStocktakeSaving] = useState(false)
  const [parties, setParties] = useState<{id:string;type:'customer'|'supplier'|'both';name:string;phone:string;address:string;notes:string;openingBalance:number;createdAt:string}[]>([])
  const [partiesLoading, setPartiesLoading] = useState(true)
  const [partySaving, setPartySaving] = useState(false)
  const [partyEditId, setPartyEditId] = useState('')
  const [newParty, setNewParty] = useState({name:'',phone:'',notes:'',totalCost:''})
  const [supplierLedgerId, setSupplierLedgerId] = useState('')
  const [supplierTransactions, setSupplierTransactions] = useState<{id:string;date:string;type:string;description:string;debit:number;credit:number;balance:number;paymentMethod?:string}[]>([])
  const [supplierBalance, setSupplierBalance] = useState(0)
  const [supplierLedgerLoading, setSupplierLedgerLoading] = useState(false)
  const [supplierPayment, setSupplierPayment] = useState({amount:'',date:jordanToday(),paymentMethod:'cash',notes:''})
  const [supplierPaymentSaving, setSupplierPaymentSaving] = useState(false)
  const [reportFrom, setReportFrom] = useState(jordanToday().slice(0, 8) + '01')
  const [reportTo, setReportTo] = useState(jordanToday())
  const [businessSettings, setBusinessSettings] = useState({storeName:'حلويات الرضوان الشامية',phone:'',address:'',branchName:'الفرع الرئيسي'})
  const [settingsSaving, setSettingsSaving] = useState(false)



  useEffect(() => {
    let cancelled = false
    fetch('/api/settings').then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'تعذر تحميل الإعدادات'); return data.settings })
      .then(settings => { if (!cancelled) setBusinessSettings(current => ({...current,...settings})) })
      .catch(() => { if (!cancelled) setNotice('تعذر تحميل إعدادات المنشأة') })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/products')
      .then(async response => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'تعذر تحميل الأصناف')
        return data.products as {id:string;code:string;name:string;unit:string;price:number}[]
      })
      .then(products => { if (!cancelled) setItems(products) })
      .catch(() => { if (!cancelled) setNotice('تعذر الاتصال بقاعدة البيانات. تأكد من ربط D1 ونشر الموقع.') })
      .finally(() => { if (!cancelled) setItemsLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/expenses').then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'تعذر تحميل المصروفات'); return data.expenses as typeof expenses }).then(rows => { if (!cancelled) setExpenses(rows) }).catch(() => { if (!cancelled) setNotice('تعذر تحميل المصروفات من قاعدة البيانات') }).finally(() => { if (!cancelled) setExpensesLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/income').then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'تعذر تحميل الإيرادات'); return data.income as typeof incomeEntries }).then(rows => { if (!cancelled) setIncomeEntries(rows) }).catch(() => { if (!cancelled) setNotice('تعذر تحميل الإيرادات من قاعدة البيانات') }).finally(() => { if (!cancelled) setIncomeLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/employees?month=' + payrollMonth).then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'تعذر تحميل الموظفين'); return data.employees as typeof employees }).then(rows => { if (!cancelled) { setEmployees(rows); if (!selectedEmployeeId && rows.length) setSelectedEmployeeId(rows[0].id) } }).catch(() => { if (!cancelled) setNotice('تعذر تحميل الموظفين. قد تحتاج قاعدة البيانات إلى تطبيق ترحيل الرواتب.') }).finally(() => { if (!cancelled) setEmployeesLoading(false) })
    return () => { cancelled = true }
  }, [payrollMonth])

  useEffect(() => {
    if (!selectedEmployeeId) { setEmployeeTransactions([]); return }
    let cancelled = false
    fetch('/api/payroll-transactions?employeeId=' + encodeURIComponent(selectedEmployeeId) + '&period=' + encodeURIComponent(payrollMonth)).then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'تعذر تحميل كشف الموظف'); return data.transactions as typeof employeeTransactions }).then(rows => { if (!cancelled) setEmployeeTransactions(rows) }).catch(() => { if (!cancelled) setNotice('تعذر تحميل كشف سحوبات الموظف') })
    return () => { cancelled = true }
  }, [selectedEmployeeId, payrollMonth])

  useEffect(() => {
    let cancelled = false
    fetch('/api/sales').then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'تعذر تحميل الفواتير'); return data.sales as typeof sales }).then(rows => { if (!cancelled) setSales(rows) }).catch(() => { if (!cancelled) setNotice('تعذر تحميل فواتير المبيعات') }).finally(() => { if (!cancelled) setSalesLoading(false) })
    return () => { cancelled = true }
  }, [])
 
  useEffect(() => {
    let cancelled = false
    fetch('/api/purchases').then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'تعذر تحميل المشتريات'); return data.purchases as typeof purchases })
      .then(rows => { if (!cancelled) setPurchases(rows) })
      .catch(() => { if (!cancelled) setNotice('تعذر تحميل فواتير المشتريات') })
      .finally(() => { if (!cancelled) setPurchasesLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/inventory').then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'تعذر تحميل المخزون'); return data.items as typeof inventory })
      .then(rows => { if (!cancelled) setInventory(rows) })
      .catch(() => { if (!cancelled) setNotice('تعذر تحميل أرصدة المخزون') })
      .finally(() => { if (!cancelled) setInventoryLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/supplier-ledger').then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error || 'تعذر تحميل الموردين'); return data.suppliers as typeof parties })
       .then(rows => { if (!cancelled) setParties(rows) })
      .catch(() => { if (!cancelled) setNotice('تعذر تحميل الموردين من قاعدة البيانات') })
      .finally(() => { if (!cancelled) setPartiesLoading(false) })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    let cancelled = false
    fetch('/api/branch-sales').then(async response => {
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر تحميل مبيعات الفروع')
      return data.records as typeof branchSales
    }).then(rows => { if (!cancelled) setBranchSales(rows) })
      .catch(() => { if (!cancelled) setNotice('تعذر تحميل سجل مبيعات الفروع؛ تأكد من تطبيق ترحيل مبيعات الفروع') })
      .finally(() => { if (!cancelled) setBranchSalesLoading(false) })
    return () => { cancelled = true }
  }, [])

  function addCartItem() {
    const product = items.find(item => item.id === selectedProductId)
    const quantity = Number(cartQuantity)
    if (!product) { setNotice('اختر صنفاً أولاً'); return }
    if (!Number.isFinite(quantity) || quantity <= 0) { setNotice('أدخل كمية صحيحة'); return }
    setCart(current => { const found = current.find(line => line.productId === product.id); return found ? current.map(line => line.productId === product.id ? {...line,quantity:line.quantity+quantity} : line) : [...current,{productId:product.id,name:product.name,unit:product.unit,price:product.price,quantity}] })
    setNotice('تمت إضافة الصنف إلى الفاتورة')
  }

  const cartSubtotal = cart.reduce((sum,line)=>sum+Math.round(line.price*1000)*Math.round(line.quantity*1000)/1000000,0)
  const cartTotal = Math.max(0,cartSubtotal-Number(saleDiscount || 0))

  async function completeSale() {
    if (!cart.length) { setNotice('أضف أصنافاً إلى الفاتورة أولاً'); return }
    const paid = salePaymentMethod === 'credit' ? 0 : (salePaid === '' ? cartTotal : Number(salePaid))
    if (!Number.isFinite(paid) || paid < 0 || paid > cartTotal) { setNotice('تحقق من قيمة المبلغ المقبوض'); return }
    setSaleSaving(true)
    try {
      const response = await fetch('/api/sales',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:cart.map(line=>({productId:line.productId,quantity:line.quantity})),discount:Number(saleDiscount || 0),paid,paymentMethod:salePaymentMethod})})
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ الفاتورة')
      setSales(current=>[data.sale,...current])
      setCart([]); setSaleDiscount('0'); setSalePaid(''); setSalePaymentMethod('cash')
      setNotice('تم حفظ الفاتورة '+data.sale.invoiceNo+' بنجاح')
      setActive('المبيعات')
    } catch(error) { setNotice(error instanceof Error ? error.message : 'تعذر حفظ الفاتورة') }
    finally { setSaleSaving(false) }
  }

  async function saveBranchDailySales(branch: 'أبو علندا' | 'العبدلي') {
    const amounts = branchSalesAmounts[branch]
    const cash = amounts.cash.trim() === '' ? 0 : Number(amounts.cash)
    const card = amounts.card.trim() === '' ? 0 : Number(amounts.card)
    const bank = amounts.bank.trim() === '' ? 0 : Number(amounts.bank)
    if ([cash, card, bank].some(value => !Number.isFinite(value) || value < 0)) {
      setNotice('تحقق من مبالغ الدفع؛ لا يمكن إدخال مبلغ سالب')
      return
    }
    if (cash + card + bank <= 0) {
      setNotice('أدخل مبلغاً واحداً على الأقل لهذا الفرع')
      return
    }
    setBranchSalesSaving(branch)
    try {
      const response = await fetch('/api/branch-sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ branch, date: branchSalesDate, cash, card, bank })
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ مبيعات الفرع')
      setBranchSales(current => [data.record, ...current.filter(row => !(row.branch === branch && row.date === branchSalesDate))])
      setBranchSalesAmounts(current => ({ ...current, [branch]: { cash: '', card: '', bank: '' } }))
      setNotice('تم حفظ مبيعات ' + branch + ' بتاريخ ' + branchSalesDate + ' بنجاح')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'تعذر حفظ مبيعات الفرع')
    } finally {
      setBranchSalesSaving(null)
    }
  }

  function addPurchaseLine() {
    const name = purchaseMaterialName.trim()
    const quantity = Number(purchaseQuantity)
    const lineTotal = Number(purchaseLineTotal)
    if (!name) { setNotice('اكتب اسم المادة التي اشتريتها'); return }
    if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(lineTotal) || lineTotal < 0) { setNotice('أدخل كمية وتكلفة إجمالية صحيحتين'); return }
    setPurchaseCart(current => {
      const found = current.find(line => line.materialName.toLowerCase() === name.toLowerCase() && line.unit === purchaseUnit)
      return found ? current.map(line => line === found ? {...line,quantity:line.quantity+quantity,lineTotal:line.lineTotal+lineTotal} : line)
        : [...current,{materialName:name,unit:purchaseUnit,quantity,lineTotal}]
    })
    setPurchaseMaterialName('')
    setPurchaseQuantity('1')
    setPurchaseLineTotal('')
    setNotice('تمت إضافة المادة إلى فاتورة الشراء')
  }

  const purchaseTotal = purchaseCart.reduce((sum,line)=>sum+line.lineTotal,0)

  async function savePurchase(e: React.FormEvent) {
    e.preventDefault()
    if (!purchaseSupplier) { setNotice('اختر المورد قبل حفظ فاتورة الشراء'); return }
    if (!purchaseCart.length) { setNotice('أضف مادة واحدة على الأقل إلى فاتورة الشراء'); return }
    const paid = purchasePaid === '' ? purchaseTotal : Number(purchasePaid)
    if (!Number.isFinite(paid) || paid < 0 || paid > purchaseTotal) { setNotice('تحقق من المبلغ المدفوع'); return }
    setPurchaseSaving(true)
    try {
      const response = await fetch('/api/purchases',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({
        supplierId:purchaseSupplier||null,items:purchaseCart.map(line=>({materialName:line.materialName,unit:line.unit,quantity:line.quantity,lineTotal:line.lineTotal})),
        paid,paymentMethod:purchasePaymentMethod
      })})
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ فاتورة الشراء')
      setPurchases(current=>[data.purchase,...current])
      setPurchaseCart([])
      setPurchaseSupplier('')
      setPurchaseMaterialName('');setPurchaseQuantity('1');setPurchaseLineTotal('')
      setPurchasePaid('')
      setPurchasePaymentMethod('cash')
      const inventoryResponse=await fetch('/api/inventory')
      const inventoryData=await inventoryResponse.json()
      if (inventoryResponse.ok) setInventory(inventoryData.items)
      setNotice('تم حفظ فاتورة الشراء وإضافة المواد إلى المخزون تلقائياً')
    } catch(error) { setNotice(error instanceof Error ? error.message : 'تعذر حفظ فاتورة الشراء') }
    finally { setPurchaseSaving(false) }
  }

  async function saveStocktake(e: React.FormEvent) {
    e.preventDefault()
    const actual = Number(stocktakeActual)
    if (!stocktakeMaterialId || stocktakeActual.trim()==='' || !Number.isFinite(actual) || actual < 0) { setNotice('اختر المادة وأدخل الكمية الموجودة فعلياً'); return }
    setStocktakeSaving(true)
    try {
      const response=await fetch('/api/inventory',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({materialId:stocktakeMaterialId,actualQuantity:actual})})
      const data=await response.json()
      if(!response.ok) throw new Error(data.error||'تعذر حفظ الجرد')
      const refreshed=await fetch('/api/inventory')
      const inventoryData=await refreshed.json()
      if(refreshed.ok) setInventory(inventoryData.items)
      setStocktakeActual('')
      setNotice(data.message+(data.delta!==0?' — فرق الجرد: '+Math.abs(data.delta):''))
    } catch(error) { setNotice(error instanceof Error?error.message:'تعذر حفظ الجرد') }
    finally { setStocktakeSaving(false) }
  }

  async function saveIncome(e: React.FormEvent) {
    e.preventDefault()
    const amount = Number(newIncome.amount)
    if (!newIncome.description.trim() || !Number.isFinite(amount) || amount <= 0) { setNotice('أدخل وصف الإيراد ومبلغاً أكبر من صفر'); return }
    try {
      const response = await fetch('/api/income', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...newIncome, description: newIncome.description.trim(), amount }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ الإيراد')
      setIncomeEntries(current => [data.income, ...current])
      setNewIncome({ category: 'إيراد آخر', description: '', amount: '', paymentMethod: 'cash' })
      setNotice('تم حفظ الإيراد بنجاح')
    } catch (error) { setNotice(error instanceof Error ? error.message : 'تعذر حفظ الإيراد') }
  }

  async function saveExpense(e: React.FormEvent) {
    e.preventDefault()
    const amount = Number(newExpense.amount)
    if (!newExpense.description.trim() || !Number.isFinite(amount) || amount <= 0) { setNotice('أدخل وصف المصروف ومبلغاً أكبر من صفر'); return }
    try {
      const response = await fetch('/api/expenses', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...newExpense, description: newExpense.description.trim(), amount }) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ المصروف')
      setExpenses(current => [data.expense, ...current])
      setNewExpense({ category: 'تشغيل', description: '', amount: '', paymentMethod: 'cash' })
      setNotice('تم حفظ المصروف بنجاح')
    } catch (error) { setNotice(error instanceof Error ? error.message : 'تعذر حفظ المصروف') }
  }


  async function saveEmployee(e: React.FormEvent) {
    e.preventDefault()
    const monthlySalary = Number(newEmployee.monthlySalary)
    if (!newEmployee.name.trim() || !Number.isFinite(monthlySalary) || monthlySalary <= 0) { setNotice('أدخل اسم الموظف وراتباً شهرياً صحيحاً'); return }
    try {
      const response = await fetch('/api/employees',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...newEmployee,name:newEmployee.name.trim(),monthlySalary})})
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ الموظف')
      setEmployees(current=>[...current,data.employee])
      setSelectedEmployeeId(data.employee.id)
      setNewEmployee({name:'',phone:'',monthlySalary:''})
      setNotice('تمت إضافة الموظف بنجاح')
    } catch(error) { setNotice(error instanceof Error ? error.message : 'تعذر حفظ الموظف') }
  }

  async function savePayrollTransaction(type: 'withdrawal' | 'salary_payment', amount: number) {
    if (!selectedEmployeeId || !Number.isFinite(amount) || amount <= 0) { setNotice('اختر موظفاً وأدخل مبلغاً صحيحاً'); return }
    setPayrollSaving(true)
    try {
      const response = await fetch('/api/payroll-transactions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({employeeId:selectedEmployeeId,type,amount,period:payrollMonth,paymentMethod:'cash',notes:type==='withdrawal'?(newWithdrawal.notes.trim()||'سحب من الراتب'):'صرف المتبقي من راتب الشهر'})})
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر تسجيل الحركة')
      const [employeesResponse,transactionsResponse] = await Promise.all([fetch('/api/employees?month='+payrollMonth),fetch('/api/payroll-transactions?employeeId='+encodeURIComponent(selectedEmployeeId)+'&period='+payrollMonth)])
      const employeesData = await employeesResponse.json()
      const transactionsData = await transactionsResponse.json()
      if (!employeesResponse.ok || !transactionsResponse.ok) throw new Error('تم تسجيل الحركة لكن تعذر تحديث الكشف؛ أعد تحميل الصفحة')
      setEmployees(employeesData.employees)
      setEmployeeTransactions(transactionsData.transactions)
      setNewWithdrawal({amount:'',notes:''})
      setNotice(type==='withdrawal'?'تم تسجيل السحبة وتحديث المتبقي':'تم صرف المتبقي من الراتب وإغلاق مستحقات هذا الشهر')
    } catch(error) { setNotice(error instanceof Error ? error.message : 'تعذر تسجيل الحركة') }
    finally { setPayrollSaving(false) }
  }

  function printPayrollStatement() {
    const employee = employees.find(item => item.id === selectedEmployeeId)
    if (!employee) { setNotice('اختر موظفاً أولاً لطباعة كشف الحساب'); return }
    const printWindow = window.open('', '_blank', 'width=900,height=700')
    if (!printWindow) { setNotice('يرجى السماح بالنوافذ المنبثقة لطباعة الكشف'); return }
    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char] || char))
    const rows = employeeTransactions.map(transaction => `<tr><td>${escapeHtml(new Date(transaction.createdAt).toLocaleString('en-GB',{timeZone:'Asia/Amman'}))}</td><td>${transaction.type === 'withdrawal' ? 'سحب من الراتب' : 'صرف راتب'}</td><td>${escapeHtml(transaction.notes || '—')}</td><td class="num">${money(transaction.amount)}</td></tr>`).join('')
    printWindow.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>كشف راتب - ${escapeHtml(employee.name)}</title><style>
      body{font-family:Arial,sans-serif;color:#18263d;padding:32px;direction:rtl}h1{text-align:center;font-size:24px;margin:0 0 6px}.sub{text-align:center;color:#66758a;margin:0 0 26px}
      .summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:24px}.card{border:1px solid #d9e1eb;border-radius:8px;padding:12px}.card span{display:block;color:#68788e;font-size:12px;margin-bottom:8px}.card b{font-size:16px;direction:ltr;display:block;text-align:right}
      table{width:100%;border-collapse:collapse}th,td{border:1px solid #d9e1eb;padding:11px;text-align:right;font-size:12px}th{background:#f1f5f9}.num{direction:ltr;text-align:right;font-weight:bold}
      .foot{margin-top:32px;display:flex;justify-content:space-between;color:#64748b;font-size:11px}@media print{body{padding:0}.no-print{display:none}}
    </style></head><body><h1>حلويات الرضوان الشامية</h1><p class="sub">كشف حساب الراتب للموظف: ${escapeHtml(employee.name)} — الشهر: ${escapeHtml(payrollMonth)}</p>
    <div class="summary"><div class="card"><span>الراتب الشهري</span><b>${money(employee.monthlySalary)}</b></div><div class="card"><span>إجمالي السحوبات</span><b>${money(employee.withdrawals)}</b></div><div class="card"><span>إجمالي ما تم صرفه</span><b>${money(employee.paid)}</b></div><div class="card"><span>المتبقي المستحق</span><b>${money(employee.remaining)}</b></div></div>
    <h3>تفاصيل الحركات</h3><table><thead><tr><th>التاريخ والوقت</th><th>نوع الحركة</th><th>البيان</th><th>المبلغ (JOD)</th></tr></thead><tbody>${rows || '<tr><td colspan="4">لا توجد حركات مسجلة لهذا الشهر.</td></tr>'}</tbody></table>
    <div class="foot"><span>تاريخ الطباعة: ${new Date().toLocaleString('en-GB',{timeZone:'Asia/Amman'})}</span><span>توقيع المستلم: __________________</span></div><script>window.onload=()=>window.print()<\/script></body></html>`)
    printWindow.document.close()
  }

  async function deleteRecord(kind: 'income'|'expense'|'branch-sale'|'sale'|'purchase'|'product'|'material'|'employee'|'payroll-transaction'|'supplier-payment'|'supplier', id: string) {
    const labels: Record<string,string> = { income:'الإيراد', expense:'المصروف', 'branch-sale':'سجل مبيعات الفرع', sale:'فاتورة البيع', purchase:'فاتورة الشراء', product:'الصنف', material:'المادة', employee:'الموظف', 'payroll-transaction':'حركة الراتب', 'supplier-payment':'دفعة المورد', supplier:'المورد' }
    if (!window.confirm('هل أنت متأكد من حذف/إلغاء ' + (labels[kind] || 'السجل') + '؟')) return
    try {
      const response = await fetch('/api/delete-record', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({kind,id}) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حذف السجل')
      if (kind==='income') setIncomeEntries(rows=>rows.filter(x=>x.id!==id))
      if (kind==='expense') setExpenses(rows=>rows.filter(x=>x.id!==id))
      if (kind==='branch-sale') setBranchSales(rows=>rows.filter(x=>x.id!==id))
      if (kind==='sale') setSales(rows=>rows.filter(x=>x.id!==id))
      if (kind==='purchase') {
        setPurchases(rows=>rows.filter(x=>x.id!==id))
        const [stockResponse, ledgerResponse] = await Promise.all([fetch('/api/inventory'), supplierLedgerId ? fetch('/api/supplier-ledger?supplierId='+encodeURIComponent(supplierLedgerId)) : Promise.resolve(null)])
        const stockData=await stockResponse.json(); if(stockResponse.ok)setInventory(stockData.items)
        if(ledgerResponse){const ledger=await ledgerResponse.json();if(ledgerResponse.ok){setSupplierTransactions(ledger.transactions);setSupplierBalance(ledger.balance)}}
      }
      if (kind==='product') setItems(rows=>rows.filter(x=>x.id!==id))
      if (kind==='material') setInventory(rows=>rows.filter(x=>x.id!==id))
      if (kind==='employee') { setEmployees(rows=>rows.filter(x=>x.id!==id)); if(selectedEmployeeId===id){setSelectedEmployeeId('');setEmployeeTransactions([])} }
      if (kind==='payroll-transaction') {
        const [employeesResponse,transactionsResponse]=await Promise.all([fetch('/api/employees?month='+payrollMonth),selectedEmployeeId?fetch('/api/payroll-transactions?employeeId='+encodeURIComponent(selectedEmployeeId)+'&period='+payrollMonth):Promise.resolve(null)])
        const employeeData=await employeesResponse.json();if(employeesResponse.ok)setEmployees(employeeData.employees)
        if(transactionsResponse){const transactionData=await transactionsResponse.json();if(transactionsResponse.ok)setEmployeeTransactions(transactionData.transactions)}
      }
      if (kind==='supplier-payment' && supplierLedgerId) {
        const ledgerResponse=await fetch('/api/supplier-ledger?supplierId='+encodeURIComponent(supplierLedgerId))
        const ledger=await ledgerResponse.json()
        if(ledgerResponse.ok){setSupplierTransactions(ledger.transactions);setSupplierBalance(ledger.balance)}
        const purchasesResponse=await fetch('/api/purchases')
        const purchasesData=await purchasesResponse.json()
        if(purchasesResponse.ok)setPurchases(purchasesData.purchases)
      }
      if (kind==='supplier') {
        setParties(rows=>rows.filter(x=>x.id!==id))
        if(supplierLedgerId===id){setSupplierLedgerId('');setSupplierTransactions([]);setSupplierBalance(0)}
      }
      setNotice(kind==='sale'||kind==='purchase'?'تم إلغاء الفاتورة مع الاحتفاظ بسجلها المحاسبي':'تم حذف السجل بنجاح')
    } catch(error) { setNotice(error instanceof Error?error.message:'تعذر حذف السجل') }
  }

  const filteredItems = useMemo(() => items.filter(i => (i.name + i.code).toLowerCase().includes(search.toLowerCase())), [items, search])

  async function saveParty(e: React.FormEvent) {
    e.preventDefault()
    if (!newParty.name.trim()) { setNotice('اكتب اسم المورد'); return }
    setPartySaving(true)
    try {
      const payload = {...newParty, type:'supplier', name:newParty.name.trim(), phone:newParty.phone.trim(), notes:newParty.notes.trim(), totalCost:Number(newParty.totalCost||0), ...(partyEditId ? {id:partyEditId} : {})}
      const response = await fetch('/api/parties', {method:partyEditId?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ بيانات المورد')
      if (partyEditId) setParties(current => current.map(p=>p.id===partyEditId?{...p,...data.party}:p))
      else setParties(current => [...current,data.party])
      setPartyEditId('')
      setNewParty({name:'',phone:'',notes:'',totalCost:''})
      setNotice(partyEditId?'تم تعديل بيانات المورد':'تمت إضافة المورد بنجاح')
    } catch(error) { setNotice(error instanceof Error?error.message:'تعذر حفظ المورد') }
    finally { setPartySaving(false) }
  }

  const visibleParties = parties.filter(p => (p.name+' '+p.phone+' '+p.address).toLowerCase().includes(search.toLowerCase()))

  const inReportRange = (value: string) => value.slice(0, 10) >= reportFrom && value.slice(0, 10) <= reportTo
  const reportSales = sales.filter(row => inReportRange(row.createdAt))
  const reportBranchSales = branchSales.filter(row => inReportRange(row.date))
  const reportPurchases = purchases.filter(row => inReportRange(row.createdAt))
  const reportExpenses = expenses.filter(row => inReportRange(row.createdAt))
  const reportIncome = incomeEntries.filter(row => inReportRange(row.createdAt))
  const reportTotals = {
    invoices: reportSales.reduce((sum, row) => sum + row.total, 0),
    branch: reportBranchSales.reduce((sum, row) => sum + row.total, 0),
    collected: reportSales.reduce((sum, row) => sum + row.paid, 0),
    due: reportSales.reduce((sum, row) => sum + row.due, 0),
    purchases: reportPurchases.reduce((sum, row) => sum + row.total, 0),
    expenses: reportExpenses.reduce((sum, row) => sum + row.amount, 0),
    income: reportIncome.reduce((sum, row) => sum + row.amount, 0),
  }

  const today = jordanToday()
  const todayInvoices = sales.filter(row => row.createdAt.slice(0,10) === today)
  const todayBranchRecords = branchSales.filter(row => row.date === today)
  const todayExpenseRows = expenses.filter(row => row.createdAt.slice(0,10) === today)
  const dashboardStats = [
    { title: 'فواتير البيع اليوم', value: money(todayInvoices.reduce((sum,row)=>sum+row.total,0)), note: todayInvoices.length + ' فاتورة مسجلة', icon: ShoppingCart, tone: 'blue' },
    { title: 'مبيعات الفروع اليوم', value: money(todayBranchRecords.reduce((sum,row)=>sum+row.total,0)), note: todayBranchRecords.length + ' سجل فرع', icon: TrendingUp, tone: 'green' },
    { title: 'مصروفات اليوم', value: money(todayExpenseRows.reduce((sum,row)=>sum+row.amount,0)), note: todayExpenseRows.length + ' حركة مصروف', icon: Wallet, tone: 'orange' },
    { title: 'ذمم فواتير البيع', value: money(sales.reduce((sum,row)=>sum+row.due,0)), note: 'المبالغ المتبقية على الفواتير', icon: Receipt, tone: 'violet' },
  ]
  const recentActivity = [
    ...sales.map(row=>({id:'s-'+row.id,type:'فاتورة بيع',label:row.invoiceNo,amount:row.total,date:row.createdAt})),
    ...purchases.map(row=>({id:'p-'+row.id,type:'فاتورة شراء',label:row.invoiceNo+' — '+(row.supplierName||'بدون مورد'),amount:row.total,date:row.createdAt})),
    ...expenses.map(row=>({id:'e-'+row.id,type:'مصروف',label:row.description,amount:row.amount,date:row.createdAt})),
    ...incomeEntries.map(row=>({id:'i-'+row.id,type:'إيراد آخر',label:row.description,amount:row.amount,date:row.createdAt})),
  ].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,8)


  useEffect(() => {
    if (!supplierLedgerId) { setSupplierTransactions([]); setSupplierBalance(0); return }
    let cancelled = false
    setSupplierLedgerLoading(true)
    fetch('/api/supplier-ledger?supplierId='+encodeURIComponent(supplierLedgerId)).then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'تعذر تحميل كشف الحساب');return data})
      .then(data=>{if(!cancelled){setSupplierTransactions(data.transactions);setSupplierBalance(data.balance)}})
      .catch(error=>{if(!cancelled)setNotice(error instanceof Error?error.message:'تعذر تحميل كشف الحساب')})
      .finally(()=>{if(!cancelled)setSupplierLedgerLoading(false)})
    return ()=>{cancelled=true}
  },[supplierLedgerId,parties])

  async function saveSupplierPayment(e: React.FormEvent) {
    e.preventDefault()
    const amount=Number(supplierPayment.amount)
    if(!supplierLedgerId||!Number.isFinite(amount)||amount<=0){setNotice('اختر المورد وأدخل مبلغ دفعة صحيح');return}
    setSupplierPaymentSaving(true)
    try{
      const response=await fetch('/api/supplier-ledger',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...supplierPayment,supplierId:supplierLedgerId,amount})})
      const data=await response.json()
      if(!response.ok)throw new Error(data.error||'تعذر تسجيل الدفعة')
      setSupplierPayment({amount:'',date:jordanToday(),paymentMethod:'cash',notes:''})
      const refresh=await fetch('/api/supplier-ledger?supplierId='+encodeURIComponent(supplierLedgerId))
      const ledger=await refresh.json()
      if(!refresh.ok)throw new Error(ledger.error||'تم تسجيل الدفعة لكن تعذر تحديث الكشف')
      setSupplierTransactions(ledger.transactions);setSupplierBalance(ledger.balance)
      const purchasesResponse=await fetch('/api/purchases')
      const purchasesData=await purchasesResponse.json()
      if(purchasesResponse.ok)setPurchases(purchasesData.purchases)
      setNotice('تم تسجيل دفعة المورد وتحديث الفواتير؛ الفاتورة تبقى محفوظة حتى بعد السداد الكامل')
    }catch(error){setNotice(error instanceof Error?error.message:'تعذر تسجيل الدفعة')}
    finally{setSupplierPaymentSaving(false)}
  }


  async function saveItem(e: React.FormEvent) {
    e.preventDefault()
    if (!newItem.code.trim() || !newItem.name.trim() || !newItem.price || Number(newItem.price) < 0) {
      setNotice('يرجى إدخال كود الصنف واسمه وسعر صحيح')
      return
    }
    if (items.some(i => i.code === newItem.code.trim() && i.id !== productEditId)) {
      setNotice('كود الصنف مستخدم مسبقاً')
      return
    }
    try {
      const payload = { ...newItem, id: productEditId || undefined, code: newItem.code.trim(), name: newItem.name.trim(), price: Number(newItem.price) }
      const response = await fetch('/api/products', { method: productEditId ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ الصنف')
      if (productEditId) setItems(current => current.map(item => item.id === productEditId ? data.product : item))
      else setItems(current => [...current, data.product])
      setProductEditId('')
      setNewItem({ code: '', name: '', unit: 'كيلو', price: '' })
      setNotice(productEditId ? 'تم تعديل بيانات الصنف بنجاح' : 'تم حفظ الصنف في قاعدة البيانات المشتركة')
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'تعذر حفظ الصنف')
    }
  }

  async function saveBusinessSettings(e: React.FormEvent) {
    e.preventDefault()
    if (!businessSettings.storeName.trim()) { setNotice('اسم المنشأة مطلوب'); return }
    setSettingsSaving(true)
    try {
      const response = await fetch('/api/settings', {method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(businessSettings)})
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'تعذر حفظ الإعدادات')
      setBusinessSettings(data.settings)
      setNotice('تم حفظ إعدادات المنشأة بنجاح')
    } catch (error) { setNotice(error instanceof Error ? error.message : 'تعذر حفظ الإعدادات') }
    finally { setSettingsSaving(false) }
  }

  function printCurrentView() {
    const source = document.querySelector('.content')
    if (!source) { setNotice('تعذر تجهيز الصفحة للطباعة'); return }
    const printWindow = window.open('', '_blank', 'width=1100,height=800')
    if (!printWindow) { setNotice('يرجى السماح بالنوافذ المنبثقة لاستخدام الطباعة'); return }
    const printable = source.cloneNode(true) as HTMLElement
    printable.querySelectorAll('form,button,input,select,.quick-actions,.mobile-scrim').forEach(element => element.remove())
    const title = document.createElement('h1')
    title.textContent = businessSettings.storeName
    title.className = 'print-brand'
    const subtitle = document.createElement('p')
    subtitle.textContent = 'تقرير: ' + active + ' — تاريخ الطباعة: ' + new Date().toLocaleString('ar-JO', { timeZone: 'Asia/Amman' })
    subtitle.className = 'print-subtitle'
    printable.prepend(subtitle)
    printable.prepend(title)
    printWindow.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>طباعة — ${active}</title><link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&display=swap" rel="stylesheet"><style>
      *{box-sizing:border-box}body{font-family:Cairo,Arial,sans-serif;color:#18263d;padding:24px;direction:rtl}.print-brand{text-align:center;font-size:23px;margin:0 0 4px}.print-subtitle{text-align:center;color:#64748b;font-size:12px;margin:0 0 24px}.content{max-width:none!important;padding:0!important}.panel,.stat-card{box-shadow:none!important;border:1px solid #dbe3ed!important;break-inside:avoid}.panel{margin:12px 0!important}.stats-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.table-wrap{overflow:visible!important}table{width:100%;border-collapse:collapse;white-space:normal!important}th,td{border:1px solid #dbe3ed;padding:8px;text-align:right;font-size:10px}th{background:#f1f5f9!important;print-color-adjust:exact;-webkit-print-color-adjust:exact}.status-tag,.count-pill{print-color-adjust:exact;-webkit-print-color-adjust:exact}.print-brand,.print-subtitle{display:block}@page{size:A4 landscape;margin:12mm}@media print{body{padding:0}.panel,.stat-card{break-inside:avoid}.table-wrap{break-inside:auto}tr{break-inside:avoid}}
    </style></head><body>${printable.outerHTML}<script>window.onload=()=>window.print()</script></body></html>`)
    printWindow.document.close()
  }

  const stats = dashboardStats

  const groups = ['عام', 'العمليات', 'المالية', 'التقارير', 'النظام']

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="mobile-scrim" aria-label="إغلاق القائمة" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><CakeSlice size={25} /></div>
          <div><strong>حلويات الرضوان</strong><span>النظام الإداري والمحاسبي</span></div>
          <button className="icon-btn close-sidebar" onClick={() => setSidebarOpen(false)} aria-label="إغلاق"><X size={19}/></button>
        </div>
        <div className="branch-switch"><div className="branch-avatar">ر</div><div><b>الفرع الرئيسي</b><small>الإدارة العامة</small></div><ChevronDown size={16}/></div>
        <nav>
          {groups.map(group => <div className="nav-group" key={group}>
            <p>{group}</p>
            {navigation.filter(n => n.group === group).map(n => {
              const Icon = n.icon
              return <button key={n.label} className={`nav-link ${active === n.label ? 'active' : ''}`} onClick={() => { setActive(n.label); setSidebarOpen(false) }}>
                <Icon size={18}/><span>{n.label}</span>{n.label === 'نقطة البيع' && <em>POS</em>}
              </button>
            })}
          </div>)}
        </nav>
        <div className="sidebar-bottom"><div className="help-card"><div className="help-icon"><CircleHelp size={18}/></div><b>تحتاج مساعدة؟</b><span>مركز المساعدة والإرشادات</span></div><div className="user-row"><div className="user-avatar">م</div><div><b>مدير النظام</b><small>حساب تجريبي للواجهة</small></div><MoreHorizontal size={19}/></div></div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-start"><button className="icon-btn menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="فتح القائمة"><Menu/></button><div className="breadcrumb">النظام الإداري <span>/</span> <b>{active}</b></div></div>
          <div className="topbar-actions"><button className="icon-btn print-current" type="button" onClick={printCurrentView} aria-label="طباعة القسم الحالي" title="طباعة / حفظ PDF"><Printer size={18}/></button><label className="search-box"><Search size={17}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="ابحث عن صنف أو كود..." /></label><button className="icon-btn notification" aria-label="الإشعارات"><Bell size={19}/><i/></button><div className="today"><CalendarDays size={16}/><span>اليوم</span></div></div>
        </header>

        <div className="content">
          <section className="welcome-row"><div><div className="eyebrow"><Sparkles size={14}/> لوحة التحكم</div><h1>أهلاً بك في <span>حلويات الرضوان الشامية</span></h1><p>نظرة عامة على حركة المحل وأهم المؤشرات المالية والتشغيلية.</p></div><button className="primary-btn" onClick={() => setShowQuick(v => !v)}><Plus size={18}/> عملية جديدة</button></section>
          {showQuick && <div className="quick-actions"><button onClick={() => setActive('نقطة البيع')}><ShoppingCart/> فاتورة بيع</button><button onClick={() => setActive('الأصناف')}><Package/> إضافة صنف</button><button onClick={() => setActive('المصروفات')}><Wallet/> تسجيل مصروف</button></div>}

          {active === 'الرئيسية' ? <>
            <section className="stats-grid">{stats.map((s) => { const Icon = s.icon; return <article className="stat-card" key={s.title}><div className="stat-top"><span>{s.title}</span><div className={`stat-icon ${s.tone}`}><Icon size={19}/></div></div><strong>{s.value}</strong><small>{s.note}</small></article> })}</section>
            <section className="dashboard-grid"><article className="panel chart-panel"><div className="panel-head"><div><h2>ملخص المبيعات</h2><p>نظرة عامة على أداء المبيعات</p></div><button className="period-btn">هذا الأسبوع <ChevronDown size={15}/></button></div><div className="empty-chart"><div className="chart-illustration"><ChartNoAxesCombined size={35}/></div><b>بانتظار أول عملية بيع</b><span>عند تسجيل الفواتير ستظهر حركة المبيعات هنا.</span></div></article><article className="panel"><div className="panel-head"><div><h2>الوصول السريع</h2><p>أهم أقسام النظام</p></div></div><div className="shortcut-list"><button onClick={() => setActive('نقطة البيع')}><span className="shortcut-icon blue"><ShoppingCart/></span><span><b>نقطة البيع</b><small>إنشاء فاتورة جديدة</small></span><ArrowUpLeft size={16}/></button><button onClick={() => setActive('الأصناف')}><span className="shortcut-icon violet"><Barcode/></span><span><b>إدارة الأصناف</b><small>الأكواد والأسعار والوحدات</small></span><ArrowUpLeft size={16}/></button><button onClick={() => setActive('المخزون')}><span className="shortcut-icon green"><Boxes/></span><span><b>حركة المخزون</b><small>الكميات والجرد والتنبيهات</small></span><ArrowUpLeft size={16}/></button><button onClick={() => setActive('التقارير')}><span className="shortcut-icon orange"><Calculator/></span><span><b>التقارير المالية</b><small>مراجعة الأداء والحسابات</small></span><ArrowUpLeft size={16}/></button></div></article></section>
            <section className="panel activity-panel"><div className="panel-head"><div><h2>آخر العمليات</h2><p>أحدث الحركات المسجلة في النظام</p></div><button className="text-btn" onClick={() => setActive('التقارير')}>عرض التقارير <ArrowUpLeft size={15}/></button></div><div className="table-wrap"><table><thead><tr><th>النوع</th><th>البيان</th><th>التاريخ</th><th>المبلغ</th></tr></thead><tbody>{recentActivity.map(row=><tr key={row.id}><td>{row.type}</td><td><b>{row.label}</b></td><td>{new Date(row.date).toLocaleDateString('en-GB')}</td><td>{money(row.amount)}</td></tr>)}</tbody></table>{recentActivity.length===0&&<div className="empty-activity"><Receipt size={23}/><span>لا توجد عمليات مسجلة حتى الآن</span></div>}</div></section>
          </>  : active === 'نقطة البيع' ? <section className="items-panel">
            <div className="panel-head" style={{marginBottom:16}}>
              <div><h2>تسجيل المبيعات اليومية</h2><p>اختر التاريخ وسجّل إجمالي مبيعات كل فرع حسب طريقة الدفع، دون أصناف أو كميات.</p></div>
              <span className="count-pill">مبيعات الفروع</span>
            </div>
            <div className="item-form" style={{gridTemplateColumns:'minmax(220px, 320px)'}}>
              <label>تاريخ المبيعات<input type="date" value={branchSalesDate} onChange={e=>setBranchSalesDate(e.target.value)}/></label>
            </div>
            {(['أبو علندا','العبدلي'] as const).map(branch => {
              const saved = branchSales.find(row => row.branch === branch && row.date === branchSalesDate)
              const amounts = branchSalesAmounts[branch]
              const enteredTotal = (Number(amounts.cash)||0) + (Number(amounts.card)||0) + (Number(amounts.bank)||0)
              return <article className="panel" key={branch} style={{marginTop:14}}>
                <div className="panel-head">
                  <div><h2>{'فرع ' + branch}</h2><p>{saved ? 'تم تسجيل مبيعات هذا الفرع لهذا التاريخ' : 'أدخل المبالغ حسب طرق الدفع المستخدمة'}</p></div>
                  <span className="count-pill">{saved ? 'مسجل' : 'بانتظار التسجيل'}</span>
                </div>
                <div className="stats-grid" style={{gridTemplateColumns:'repeat(3,minmax(0,1fr))',marginTop:14,marginBottom:10}}>
                  <article className="stat-card"><div className="stat-top"><span>نقداً</span></div><strong>{money(saved?.cash || 0)}</strong></article>
                  <article className="stat-card"><div className="stat-top"><span>فيزا</span></div><strong>{money(saved?.card || 0)}</strong></article>
                  <article className="stat-card"><div className="stat-top"><span>تحويل بنكي</span></div><strong>{money(saved?.bank || 0)}</strong></article>
                </div>
                <div className="item-form" style={{gridTemplateColumns:'repeat(3,minmax(0,1fr))'}}>
                  <label>المبيعات النقدية (د.أ)<input type="number" min="0" step="0.001" value={amounts.cash} placeholder="اتركه فارغاً إذا لا يوجد" onChange={e=>setBranchSalesAmounts(current=>({...current,[branch]:{...current[branch],cash:e.target.value}}))}/></label>
                  <label>مبيعات الفيزا (د.أ)<input type="number" min="0" step="0.001" value={amounts.card} placeholder="اختياري" onChange={e=>setBranchSalesAmounts(current=>({...current,[branch]:{...current[branch],card:e.target.value}}))}/></label>
                  <label>التحويل البنكي (د.أ)<input type="number" min="0" step="0.001" value={amounts.bank} placeholder="اختياري" onChange={e=>setBranchSalesAmounts(current=>({...current,[branch]:{...current[branch],bank:e.target.value}}))}/></label>
                </div>
                <div className="panel-head" style={{marginTop:10}}>
                  <b>الإجمالي المدخل: {money(enteredTotal)}</b>
                  <button className="primary-btn" type="button" disabled={branchSalesSaving!==null} onClick={()=>saveBranchDailySales(branch)}>{branchSalesSaving===branch?'جارٍ الحفظ...':saved?'تحديث مبيعات اليوم':'حفظ مبيعات اليوم'}</button>
                </div>
                {saved && <p className="notice">الإجمالي المسجل لهذا الفرع: {money(saved.total)}. عند الحفظ مرة أخرى لنفس الفرع والتاريخ سيتم تحديث الأرقام بدلاً من تكرار السجل.</p>}
              </article>
            })}
            <section className="panel" style={{marginTop:16}}>
              <div className="panel-head"><div><h2>سجل مبيعات الفروع</h2><p>آخر الأيام المسجلة لكل فرع</p></div></div>
              <div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>الفرع</th><th>نقداً</th><th>فيزا</th><th>تحويل</th><th>الإجمالي</th><th>إجراء</th></tr></thead><tbody>{branchSales.map(row=><tr key={row.id}><td>{row.date}</td><td><b>{row.branch}</b></td><td>{money(row.cash)}</td><td>{money(row.card)}</td><td>{money(row.bank)}</td><td><b>{money(row.total)}</b></td><td><button className="text-btn" type="button" onClick={()=>deleteRecord('branch-sale',row.id)}><Trash2 size={15}/> مسح</button></td></tr>)}</tbody></table>{branchSales.length===0 && <div className="table-empty">{branchSalesLoading?'جارٍ تحميل سجل المبيعات...':'لا توجد مبيعات فروع مسجلة بعد.'}</div>}</div>
            </section>
            {notice && <p className="notice">{notice}</p>}
          </section> : active === 'المبيعات' ? <section className="panel items-panel"><div className="panel-head"><div><h2>فواتير المبيعات</h2><p>سجل الفواتير المعتمدة والمبالغ المتبقية</p></div><button className="primary-btn" onClick={()=>setActive('نقطة البيع')}><Plus size={16}/> فاتورة جديدة</button></div><div className="table-wrap"><table><thead><tr><th>رقم الفاتورة</th><th>التاريخ</th><th>الإجمالي</th><th>الخصم</th><th>الصافي</th><th>المقبوض</th><th>المتبقي</th><th>حالة السداد</th><th>الدفع</th><th>إجراء</th></tr></thead><tbody>{sales.map(s=><tr key={s.id}><td><code>{s.invoiceNo}</code></td><td>{new Date(s.createdAt).toLocaleDateString('en-GB')}</td><td>{money(s.subtotal)}</td><td>{money(s.discount)}</td><td><b>{money(s.total)}</b></td><td>{money(s.paid)}</td><td>{money(s.due)}</td><td><span className={`status-tag ${s.due<=0.0005?'status-paid':s.paid>0?'status-partial':'status-unpaid'}`}>{s.due<=0.0005?'مكتملة':s.paid>0?'باقي جزء':'غير مسددة'}</span></td><td>{({cash:'نقداً',bank:'تحويل',card:'بطاقة',credit:'آجل'} as Record<string,string>)[s.paymentMethod]||s.paymentMethod}</td><td><button className="text-btn" type="button" onClick={()=>deleteRecord('sale',s.id)}><Trash2 size={15}/> إلغاء</button></td></tr>)}</tbody></table>{sales.length===0 && <div className="table-empty">{salesLoading?'جارٍ تحميل الفواتير...':'لا توجد فواتير مبيعات مسجلة بعد.'}</div>}</div></section> : active === 'المشتريات' ? <section className="panel items-panel">
            <div className="panel-head"><div><h2>إضافة فاتورة مشتريات</h2><p>أدخل أي مادة خام أو مستلزم تشتريه، دون الحاجة لتعريفه مسبقاً ضمن الأصناف.</p></div><span className="count-pill">{purchases.length} فاتورة</span></div>
            <form className="item-form" onSubmit={e=>e.preventDefault()}>
              <label>اختر المورد<select value={purchaseSupplier} onChange={e=>setPurchaseSupplier(e.target.value)}><option value="">اختر المورد</option>{parties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
              <label>اسم المادة أو المستلزم<input value={purchaseMaterialName} onChange={e=>setPurchaseMaterialName(e.target.value)} placeholder="مثال: سمنة، فستق، زيت، ورق، علب"/></label>
              <label>وحدة القياس<select value={purchaseUnit} onChange={e=>setPurchaseUnit(e.target.value)}><option>كيلو</option><option>غرام</option><option>طن</option><option>تنكة</option><option>لتر</option><option>علبة</option><option>كرتونة</option><option>رزمة</option><option>حبة</option><option>كيس</option><option>قطعة</option><option>وحدة</option></select></label>
              <label>الكمية<input type="number" min="0.001" step="0.001" value={purchaseQuantity} onChange={e=>setPurchaseQuantity(e.target.value)} placeholder="مثال: 20"/></label>
              <label>كم كلفتك الكمية كلها؟ (د.أ)<input type="number" min="0" step="0.001" value={purchaseLineTotal} onChange={e=>setPurchaseLineTotal(e.target.value)} placeholder="التكلفة الإجمالية"/></label>
              <button className="secondary-btn" type="button" onClick={addPurchaseLine}><Plus size={16}/> إضافة المادة للفاتورة</button>
            </form>
            {purchaseCart.length>0 && <><div className="table-wrap"><table><thead><tr><th>المادة</th><th>الكمية</th><th>التكلفة الإجمالية</th><th>إجراء</th></tr></thead><tbody>{purchaseCart.map((line,index)=><tr key={line.materialName+line.unit+index}><td><b>{line.materialName}</b></td><td>{line.quantity} {line.unit}</td><td>{money(line.lineTotal)}</td><td><button className="text-btn" type="button" onClick={()=>setPurchaseCart(rows=>rows.filter((_,i)=>i!==index))}><Trash2 size={15}/> مسح</button></td></tr>)}</tbody></table></div>
              <form className="item-form" onSubmit={savePurchase}><label>إجمالي الفاتورة<strong>{money(purchaseTotal)}</strong></label><label>المبلغ المدفوع<input type="number" min="0" max={purchaseTotal} step="0.001" value={purchasePaid} onChange={e=>setPurchasePaid(e.target.value)} placeholder={purchaseTotal.toFixed(3)}/></label><label>طريقة الدفع<select value={purchasePaymentMethod} onChange={e=>setPurchasePaymentMethod(e.target.value)}><option value="cash">نقداً</option><option value="card">بطاقة</option><option value="bank">تحويل بنكي</option></select></label><button className="primary-btn form-submit" type="submit" disabled={purchaseSaving}>{purchaseSaving?'جارٍ الحفظ...':'إضافة فاتورة المشتريات'}</button></form></>}
            {notice && <p className="notice">{notice}</p>}
            <div className="table-wrap"><table><thead><tr><th>رقم الفاتورة</th><th>المورد</th><th>التاريخ</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>حالة الفاتورة</th><th>إجراء</th></tr></thead><tbody>{purchases.map(p=><tr key={p.id}><td><code>{p.invoiceNo}</code></td><td>{p.supplierName||'—'}</td><td>{new Date(p.createdAt).toLocaleDateString('en-GB')}</td><td>{money(p.total)}</td><td>{money(p.paid)}</td><td>{money(p.due)}</td><td><span className={`status-tag ${p.due<=0.0005?'status-paid':p.paid>0?'status-partial':'status-unpaid'}`}>{p.due<=0.0005?'مكتملة':p.paid>0?'باقي جزء':'غير مسددة'}</span></td><td><button className="text-btn" type="button" onClick={()=>deleteRecord('purchase',p.id)}><Trash2 size={15}/> إلغاء</button></td></tr>)}</tbody></table>{purchases.length===0&&<div className="table-empty">{purchasesLoading?'جارٍ تحميل المشتريات...':'لا توجد فواتير مشتريات بعد.'}</div>}</div>
          </section> : active === 'المخزون' ? <section className="panel items-panel">
            <div className="panel-head"><div><h2>مخزون المواد والمستلزمات</h2><p>المشتريات تزيد الرصيد تلقائياً، والجرد الفعلي يحسب الفرق والاستهلاك/العجز.</p></div><span className="count-pill">{inventory.length} مادة</span></div>
            <form className="item-form" onSubmit={saveStocktake}>
              <label>اختر المادة للجرد<select value={stocktakeMaterialId} onChange={e=>setStocktakeMaterialId(e.target.value)}><option value="">اختر مادة</option>{inventory.map(item=><option key={item.id} value={item.id}>{item.name} — المتبقي بالنظام: {item.stock} {item.unit}</option>)}</select></label>
              <label>الكمية الموجودة فعلياً<input type="number" min="0" step="0.001" value={stocktakeActual} onChange={e=>setStocktakeActual(e.target.value)} placeholder="عدّ الموجود وأدخل الكمية"/></label>
              <button className="primary-btn form-submit" type="submit" disabled={stocktakeSaving}>{stocktakeSaving?'جارٍ حفظ الجرد...':'حفظ الجرد وتحديث المخزون'}</button>
            </form>
            {notice && <p className="notice">{notice}</p>}
            <div className="table-wrap"><table><thead><tr><th>المادة أو المستلزم</th><th>الوحدة</th><th>إجمالي ما اشتريته</th><th>الاستهلاك / الفرق المسجل</th><th>المتبقي حالياً</th><th>الحالة</th><th>إجراء</th></tr></thead><tbody>{inventory.map(item=><tr key={item.id}><td><b>{item.name}</b></td><td>{item.unit}</td><td>{(item.purchased||0).toFixed(3)}</td><td>{(item.consumed||0).toFixed(3)}</td><td><b>{item.stock.toFixed(3)} {item.unit}</b></td><td>{item.low?<span className="coming-tag">منخفض</span>:<span>متوفر</span>}</td><td><button className="text-btn" type="button" onClick={()=>deleteRecord('material',item.id)}><Trash2 size={15}/> مسح</button></td></tr>)}</tbody></table>{inventory.length===0&&<div className="table-empty">{inventoryLoading?'جارٍ تحميل المخزون...':'لا توجد مواد أو أصناف في المخزون.'}</div>}</div>
          </section> : active === 'الموظفون والرواتب' ? <section className="panel items-panel"><div className="panel-head"><div><h2>الموظفون والرواتب والسحوبات</h2><p>إدارة الرواتب الشهرية وتسجيل السحوبات وصرف المتبقي</p></div><span className="count-pill">{employees.length} موظف</span>{selectedEmployeeId&&<button className="text-btn" type="button" onClick={()=>deleteRecord('employee',selectedEmployeeId)}><Trash2 size={15}/> حذف الموظف المحدد</button>}</div><form className="item-form" onSubmit={saveEmployee}><label>اسم الموظف<input value={newEmployee.name} onChange={e=>setNewEmployee({...newEmployee,name:e.target.value})} placeholder="مثال: محمد"/></label><label>رقم الهاتف (اختياري)<input value={newEmployee.phone} onChange={e=>setNewEmployee({...newEmployee,phone:e.target.value})} placeholder="07xxxxxxxx"/></label><label>الراتب الشهري (د.أ)<input type="number" min="0.001" step="0.001" value={newEmployee.monthlySalary} onChange={e=>setNewEmployee({...newEmployee,monthlySalary:e.target.value})} placeholder="500.000"/></label><button className="primary-btn form-submit" type="submit"><Plus size={17}/> إضافة موظف</button></form><div className="item-form"><label>الشهر المحاسبي<input type="month" value={payrollMonth} onChange={e=>setPayrollMonth(e.target.value)}/></label><label>اختر الموظف<select value={selectedEmployeeId} onChange={e=>setSelectedEmployeeId(e.target.value)}><option value="">اختر موظفاً</option>{employees.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label></div>{(() => { const employee=employees.find(e=>e.id===selectedEmployeeId); return employee ? <><div className="stats-grid"><article className="stat-card"><div className="stat-top"><span>الراتب الشهري</span></div><strong>{money(employee.monthlySalary)}</strong></article><article className="stat-card"><div className="stat-top"><span>إجمالي السحوبات</span></div><strong>{money(employee.withdrawals)}</strong></article><article className="stat-card"><div className="stat-top"><span>المتبقي المستحق</span></div><strong>{money(employee.remaining)}</strong></article><article className="stat-card"><div className="stat-top"><span>ما تم صرفه من الراتب</span></div><strong>{money(employee.paid)}</strong></article></div><form className="item-form" onSubmit={e=>{e.preventDefault();savePayrollTransaction('withdrawal',Number(newWithdrawal.amount))}}><label>مبلغ السحبة (د.أ)<input type="number" min="0.001" step="0.001" max={employee.remaining} value={newWithdrawal.amount} onChange={e=>setNewWithdrawal({...newWithdrawal,amount:e.target.value})} placeholder="20.000"/></label><label>البيان (اختياري)<input value={newWithdrawal.notes} onChange={e=>setNewWithdrawal({...newWithdrawal,notes:e.target.value})} placeholder="سحب نقدي من الراتب"/></label><button className="primary-btn form-submit" type="submit" disabled={payrollSaving || employee.remaining<=0}><Plus size={17}/> تسجيل سحبة</button><button className="primary-btn form-submit" type="button" disabled={payrollSaving || employee.remaining<=0} onClick={()=>savePayrollTransaction('salary_payment',employee.remaining)}><Banknote size={17}/> صرف المتبقي ({money(employee.remaining)})</button></form><div className="panel-head"><div><h2>كشف حساب {employee.name}</h2><p>تفاصيل السحوبات وصرف الراتب للشهر المحدد</p></div><button className="primary-btn" type="button" onClick={printPayrollStatement}><Printer size={16}/> طباعة كشف الراتب</button></div><div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>نوع الحركة</th><th>البيان</th><th>المبلغ</th><th>إجراء</th></tr></thead><tbody>{employeeTransactions.map(t=><tr key={t.id}><td>{new Date(t.createdAt).toLocaleString('en-GB')}</td><td>{t.type==='withdrawal'?'سحب من الراتب':'صرف راتب'}</td><td>{t.notes||'—'}</td><td>{money(t.amount)}</td><td><button className="text-btn" type="button" onClick={()=>deleteRecord('payroll-transaction',t.id)}><Trash2 size={15}/> مسح</button></td></tr>)}</tbody></table>{employeeTransactions.length===0 && <div className="table-empty">لا توجد سحوبات أو دفعات مسجلة لهذا الموظف في هذا الشهر.</div>}</div></> : <div className="table-empty">{employeesLoading?'جارٍ تحميل الموظفين...':'أضف موظفاً ثم اختره لعرض كشف حسابه.'}</div> })()}{notice && <p className="notice">{notice}</p>}</section> : active === 'الإيرادات' ? <section className="panel items-panel"><div className="panel-head"><div><h2>إدارة الإيرادات</h2><p>تسجيل الإيرادات الأخرى ومتابعة المقبوضات</p></div><span className="count-pill">{incomeEntries.length} حركة</span></div><form className="item-form" onSubmit={saveIncome}><label>التصنيف<select value={newIncome.category} onChange={e => setNewIncome({...newIncome,category:e.target.value})}><option>إيراد آخر</option><option>خدمات</option><option>توصيل</option><option>تعويضات</option><option>متنوع</option></select></label><label>وصف الإيراد<input value={newIncome.description} onChange={e => setNewIncome({...newIncome,description:e.target.value})} placeholder="مثال: إيراد خدمة توصيل"/></label><label>المبلغ (د.أ)<input type="number" min="0.001" step="0.001" value={newIncome.amount} onChange={e => setNewIncome({...newIncome,amount:e.target.value})} placeholder="0.000"/></label><label>طريقة القبض<select value={newIncome.paymentMethod} onChange={e => setNewIncome({...newIncome,paymentMethod:e.target.value})}><option value="cash">نقداً</option><option value="bank">تحويل بنكي</option><option value="card">بطاقة</option></select></label><button className="primary-btn form-submit" type="submit"><Plus size={17}/> حفظ الإيراد</button></form>{notice && <p className="notice">{notice}</p>}<div className="table-wrap"><table><thead><tr><th>رقم الحركة</th><th>التصنيف</th><th>الوصف</th><th>طريقة القبض</th><th>المبلغ</th><th>التاريخ</th><th>إجراء</th></tr></thead><tbody>{incomeEntries.map(x => <tr key={x.id}><td><code>{x.incomeNo}</code></td><td>{x.category}</td><td><b>{x.description}</b></td><td>{({cash:'نقداً',bank:'تحويل بنكي',card:'بطاقة'} as Record<string,string>)[x.paymentMethod] || x.paymentMethod}</td><td>{money(x.amount)}</td><td>{new Date(x.createdAt).toLocaleDateString('en-GB')}</td><td><button className="text-btn" type="button" onClick={()=>deleteRecord('income',x.id)}><Trash2 size={15}/> مسح</button></td></tr>)}</tbody></table>{incomeEntries.length === 0 && <div className="table-empty">{incomeLoading ? 'جارٍ تحميل الإيرادات...' : 'لا توجد إيرادات مسجلة بعد.'}</div>}</div></section> : active === 'المصروفات' ? <section className="panel items-panel"><div className="panel-head"><div><h2>إدارة المصروفات</h2><p>تسجيل ومتابعة مصاريف المحل اليومية</p></div><span className="count-pill">{expenses.length} حركة</span></div><form className="item-form" onSubmit={saveExpense}><label>التصنيف<select value={newExpense.category} onChange={e => setNewExpense({...newExpense,category:e.target.value})}><option>تشغيل</option><option>رواتب</option><option>إيجار</option><option>كهرباء وماء</option><option>مواد خام</option><option>نقل وتوصيل</option><option>صيانة</option><option>أخرى</option></select></label><label>وصف المصروف<input value={newExpense.description} onChange={e => setNewExpense({...newExpense,description:e.target.value})} placeholder="مثال: فاتورة كهرباء المحل"/></label><label>المبلغ (د.أ)<input type="number" min="0.001" step="0.001" value={newExpense.amount} onChange={e => setNewExpense({...newExpense,amount:e.target.value})} placeholder="0.000"/></label><label>طريقة الدفع<select value={newExpense.paymentMethod} onChange={e => setNewExpense({...newExpense,paymentMethod:e.target.value})}><option value="cash">نقداً</option><option value="bank">تحويل بنكي</option><option value="card">بطاقة</option></select></label><button className="primary-btn form-submit" type="submit"><Plus size={17}/> حفظ المصروف</button></form>{notice && <p className="notice">{notice}</p>}<div className="table-wrap"><table><thead><tr><th>رقم الحركة</th><th>التصنيف</th><th>الوصف</th><th>طريقة الدفع</th><th>المبلغ</th><th>التاريخ</th><th>إجراء</th></tr></thead><tbody>{expenses.map(x => <tr key={x.id}><td><code>{x.expenseNo}</code></td><td>{x.category}</td><td><b>{x.description}</b></td><td>{({cash:'نقداً',bank:'تحويل بنكي',card:'بطاقة'} as Record<string,string>)[x.paymentMethod] || x.paymentMethod}</td><td>{money(x.amount)}</td><td>{new Date(x.createdAt).toLocaleDateString('en-GB')}</td><td><button className="text-btn" type="button" onClick={()=>deleteRecord('expense',x.id)}><Trash2 size={15}/> مسح</button></td></tr>)}</tbody></table>{expenses.length === 0 && <div className="table-empty">{expensesLoading ? 'جارٍ تحميل المصروفات...' : 'لا توجد مصروفات مسجلة. أضف أول مصروف من النموذج أعلاه.'}</div>}</div></section> : active === 'الأصناف' ? <section className="panel items-panel"><div className="panel-head"><div><h2>إدارة الأصناف</h2><p>تعريف المنتجات وأكوادها وأسعار وحدات البيع</p></div><span className="count-pill">{items.length} صنف</span></div><form className="item-form" onSubmit={saveItem}><label>كود الصنف<input value={newItem.code} onChange={e => setNewItem({...newItem,code:e.target.value})} placeholder="مثال: SW-001"/></label><label>اسم الصنف<input value={newItem.name} onChange={e => setNewItem({...newItem,name:e.target.value})} placeholder="مثال: بقلاوة بالفستق"/></label><label>وحدة البيع<select value={newItem.unit} onChange={e => setNewItem({...newItem,unit:e.target.value})}><option>كيلو</option><option>نصف كيلو</option><option>ربع كيلو</option><option>100 غرام</option><option>حبة</option><option>علبة</option><option>صينية</option></select></label><label>سعر البيع (د.أ)<input type="number" min="0" step="0.001" value={newItem.price} onChange={e => setNewItem({...newItem,price:e.target.value})} placeholder="0.000"/></label><button className="primary-btn form-submit" type="submit"><Plus size={17}/> {productEditId ? 'حفظ التعديلات' : 'حفظ الصنف'}</button>{productEditId && <button className="text-btn" type="button" onClick={()=>{setProductEditId('');setNewItem({code:'',name:'',unit:'كيلو',price:''})}}>إلغاء التعديل</button>}</form>{notice && <p className="notice">{notice}</p>}<div className="table-wrap"><table><thead><tr><th>كود الصنف</th><th>اسم الصنف</th><th>وحدة البيع</th><th>سعر البيع</th><th>إجراء</th></tr></thead><tbody>{filteredItems.map(i => <tr key={i.code}><td><code>{i.code}</code></td><td><b>{i.name}</b></td><td>{i.unit}</td><td>{money(i.price)}</td><td><button className="text-btn" type="button" onClick={()=>{setProductEditId(i.id);setNewItem({code:i.code,name:i.name,unit:i.unit,price:String(i.price)})}}>تعديل</button><button className="text-btn" type="button" onClick={()=>deleteRecord('product',i.id)}><Trash2 size={15}/> مسح</button></td></tr>)}</tbody></table>{filteredItems.length === 0 && <div className="table-empty">{itemsLoading ? 'جارٍ تحميل الأصناف...' : 'لا توجد أصناف بعد. أضف أول صنف من النموذج أعلاه.'}</div>}</div></section>  : active === 'الموردون' || active === 'كشف الحساب' ? <section className="panel items-panel">
            <div className="panel-head"><div><h2>حسابات الموردين</h2><p>سجّل مشترياتك من كل مورد، والدفعات التي تسددها له، وتابع الرصيد المتبقي بالتاريخ.</p></div><span className="count-pill">{visibleParties.length} مورد</span></div>
            <form className="item-form" onSubmit={saveParty}>
              <label>اسم المورد<input value={newParty.name} onChange={e=>setNewParty({...newParty,name:e.target.value})} placeholder="مثال: تاجر الفستق"/></label>
              <label>رقم الهاتف (اختياري)<input value={newParty.phone} onChange={e=>setNewParty({...newParty,phone:e.target.value})} placeholder="07xxxxxxxx"/></label>
              
              <label>نوع البضاعة / ملاحظات<input value={newParty.notes} onChange={e=>setNewParty({...newParty,notes:e.target.value})} placeholder="مثال: فستق حلبي، جوز، سمنة"/></label>
              <label>التكلفة الإجمالية / الرصيد الافتتاحي (د.أ)<input type="number" min="0" step="0.001" value={newParty.totalCost} onChange={e=>setNewParty({...newParty,totalCost:e.target.value})} placeholder="مثال: 5000"/></label>
              <button className="primary-btn form-submit" type="submit" disabled={partySaving}>{partySaving?'جارٍ الحفظ...':partyEditId?'حفظ التعديلات':'إضافة مورد'}</button>
              {partyEditId && <button className="text-btn" type="button" onClick={()=>{setPartyEditId('');setNewParty({name:'',phone:'',notes:'',totalCost:''})}}>إلغاء التعديل</button>}
            </form>
            <div className="table-wrap"><table><thead><tr><th>المورد</th><th>الهاتف</th><th>إجراء</th></tr></thead><tbody>{visibleParties.map(p=><tr key={p.id}><td><b>{p.name}</b></td><td>{p.phone||'—'}</td><td><button className="text-btn" type="button" onClick={()=>{setPartyEditId(p.id);setNewParty({name:p.name,phone:p.phone,notes:p.notes,totalCost:String(p.openingBalance||0)})}}>تعديل</button><button className="text-btn" type="button" onClick={()=>setSupplierLedgerId(p.id)}>كشف الحساب</button><button className="text-btn" type="button" disabled={p.openingBalance>0} title={p.openingBalance>0?'لا يمكن حذف مورد له رصيد افتتاحي':'مسح المورد'} onClick={()=>deleteRecord('supplier',p.id)}><Trash2 size={15}/> {p.openingBalance>0?'محمي برصيد افتتاحي':'مسح'}</button></td></tr>)}</tbody></table>{visibleParties.length===0&&<div className="table-empty">{partiesLoading?'جارٍ تحميل الموردين...':'لا يوجد موردون بعد. أضف أول مورد من النموذج أعلاه.'}</div>}</div>
            <div className="panel-head"><div><h2>كشف حساب المورد</h2><p>الفواتير تزيد المبلغ المستحق، والدفعات تخفّضه.</p></div></div>
            <div className="item-form"><label>اختر المورد<select value={supplierLedgerId} onChange={e=>setSupplierLedgerId(e.target.value)}><option value="">اختر المورد</option>{parties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label>التكلفة الإجمالية<strong>{money(supplierTransactions.reduce((sum,t)=>sum+(['purchase','opening'].includes(t.type)?t.debit:0),0))}</strong></label><label>مجموع المدفوع<strong>{money(supplierTransactions.reduce((sum,t)=>sum+t.credit,0))}</strong></label><label>الرصيد المتبقي<strong>{money(supplierBalance)}</strong></label><label>حالة الحساب<strong>{!supplierLedgerId?'—':supplierBalance<=0.0005?'مكتمل':supplierTransactions.some(t=>t.credit>0)?'باقي جزء':'غير مسدد'}</strong></label></div>
            {supplierLedgerId && <form className="item-form" onSubmit={saveSupplierPayment}>
              <label>مبلغ الدفعة (د.أ)<input type="number" min="0.001" step="0.001" value={supplierPayment.amount} onChange={e=>setSupplierPayment({...supplierPayment,amount:e.target.value})} placeholder="مثال: 300.000"/></label>
              <label>تاريخ الدفعة<input type="date" value={supplierPayment.date} onChange={e=>setSupplierPayment({...supplierPayment,date:e.target.value})}/></label>
              <label>طريقة الدفع<select value={supplierPayment.paymentMethod} onChange={e=>setSupplierPayment({...supplierPayment,paymentMethod:e.target.value})}><option value="cash">نقداً</option><option value="bank">تحويل بنكي</option><option value="card">بطاقة</option></select></label>
              <label>ملاحظات (اختياري)<input value={supplierPayment.notes} onChange={e=>setSupplierPayment({...supplierPayment,notes:e.target.value})} placeholder="دفعة من الحساب"/></label>
              <button className="primary-btn form-submit" type="submit" disabled={supplierPaymentSaving}>{supplierPaymentSaving?'جارٍ تسجيل الدفعة...':'تسجيل دفعة للمورد'}</button>
            </form>}
            {notice && <p className="notice">{notice}</p>}
            <div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>البيان</th><th>عليه</th><th>له / مدفوع</th><th>الرصيد بعد الحركة</th><th>إجراء</th></tr></thead><tbody>{supplierTransactions.map(t=><tr key={t.id}><td>{new Date(t.date).toLocaleDateString('en-GB')}</td><td>{t.description}</td><td>{t.debit?money(t.debit):'—'}</td><td>{t.credit?money(t.credit):'—'}</td><td><b>{money(t.balance)}</b></td><td>{t.type==='payment'&&t.paymentMethod?<button className="text-btn" type="button" onClick={()=>deleteRecord('supplier-payment',t.id)}><Trash2 size={15}/> مسح الدفعة</button>:null}</td></tr>)}</tbody></table>{supplierLedgerLoading?<div className="table-empty">جارٍ تحميل كشف الحساب...</div>:supplierLedgerId&&supplierTransactions.length===0?<div className="table-empty">لا توجد فواتير أو دفعات مسجلة لهذا المورد حتى الآن.</div>:null}</div>
          </section> : active === 'التقارير' ? <section className="items-panel">
            <section className="panel">
              <div className="panel-head"><div><h2>التقارير المالية والتشغيلية</h2><p>ملخص الحركات المحفوظة في قاعدة البيانات للفترة المحددة.</p></div><span className="count-pill">{reportFrom} — {reportTo}</span></div>
              <div className="item-form"><label>من تاريخ<input type="date" value={reportFrom} max={reportTo} onChange={e=>setReportFrom(e.target.value)}/></label><label>إلى تاريخ<input type="date" value={reportTo} min={reportFrom} onChange={e=>setReportTo(e.target.value)}/></label></div>
              <div className="stats-grid">
                <article className="stat-card"><span>إجمالي فواتير المبيعات</span><strong>{money(reportTotals.invoices)}</strong><small>{reportSales.length} فاتورة</small></article>
                <article className="stat-card"><span>مبيعات الفروع المسجلة</span><strong>{money(reportTotals.branch)}</strong><small>{reportBranchSales.length} سجل — منفصلة عن الفواتير</small></article>
                <article className="stat-card"><span>المقبوض من الفواتير</span><strong>{money(reportTotals.collected)}</strong><small>المدفوع فعلياً</small></article>
                <article className="stat-card"><span>المتبقي على فواتير البيع</span><strong>{money(reportTotals.due)}</strong><small>ذمم غير محصلة</small></article>
                <article className="stat-card"><span>المشتريات</span><strong>{money(reportTotals.purchases)}</strong><small>{reportPurchases.length} فاتورة شراء</small></article>
                <article className="stat-card"><span>المصروفات</span><strong>{money(reportTotals.expenses)}</strong><small>{reportExpenses.length} حركة</small></article>
                <article className="stat-card"><span>الإيرادات الأخرى</span><strong>{money(reportTotals.income)}</strong><small>{reportIncome.length} حركة</small></article>
              </div>
              <p className="notice">مهم: مبيعات الفروع والفواتير تظهر منفصلة حتى لا يتم جمعها مرتين. لم نضع رقم صافي ربح تقديرياً؛ يلزم استكمال ربط تكلفة البضاعة المباعة بالمخزون قبل اعتماد الربح.</p>
            </section>
            <section className="panel"><div className="panel-head"><div><h2>تفاصيل الحركات</h2><p>المشتريات والمصروفات والإيرادات ضمن الفترة.</p></div></div>
              <div className="table-wrap"><table><thead><tr><th>النوع</th><th>البيان</th><th>التاريخ</th><th>المبلغ</th></tr></thead><tbody>
                {reportPurchases.map(row=><tr key={'p-'+row.id}><td>مشتريات</td><td>{row.invoiceNo} — {row.supplierName||'بدون مورد'}</td><td>{new Date(row.createdAt).toLocaleDateString('en-GB')}</td><td>{money(row.total)}</td></tr>)}
                {reportExpenses.map(row=><tr key={'e-'+row.id}><td>مصروف</td><td>{row.category} — {row.description}</td><td>{new Date(row.createdAt).toLocaleDateString('en-GB')}</td><td>{money(row.amount)}</td></tr>)}
                {reportIncome.map(row=><tr key={'i-'+row.id}><td>إيراد آخر</td><td>{row.category} — {row.description}</td><td>{new Date(row.createdAt).toLocaleDateString('en-GB')}</td><td>{money(row.amount)}</td></tr>)}
              </tbody></table>{reportPurchases.length+reportExpenses.length+reportIncome.length===0&&<div className="table-empty">لا توجد حركات في الفترة المحددة.</div>}</div>
            </section>
            <section className="panel"><div className="panel-head"><div><h2>سجل مبيعات الفروع</h2><p>ملخص منفصل عن فواتير المبيعات.</p></div></div><div className="table-wrap"><table><thead><tr><th>التاريخ</th><th>الفرع</th><th>نقداً</th><th>بطاقة</th><th>تحويل</th><th>الإجمالي</th></tr></thead><tbody>{reportBranchSales.map(row=><tr key={row.id}><td>{row.date}</td><td>{row.branch}</td><td>{money(row.cash)}</td><td>{money(row.card)}</td><td>{money(row.bank)}</td><td>{money(row.total)}</td></tr>)}</tbody></table>{reportBranchSales.length===0&&<div className="table-empty">لا توجد سجلات فروع في الفترة المحددة.</div>}</div></section>
          </section> : active === 'الإعدادات' ? <section className="panel items-panel"><div className="panel-head"><div><h2>إعدادات المنشأة</h2><p>بيانات المحل التي تظهر في التقارير والمستندات المطبوعة.</p></div></div><form className="item-form" onSubmit={saveBusinessSettings}><label>اسم المنشأة<input required maxLength={120} value={businessSettings.storeName} onChange={e=>setBusinessSettings({...businessSettings,storeName:e.target.value})}/></label><label>رقم الهاتف<input maxLength={120} value={businessSettings.phone} onChange={e=>setBusinessSettings({...businessSettings,phone:e.target.value})} placeholder="رقم التواصل"/></label><label>العنوان<input maxLength={300} value={businessSettings.address} onChange={e=>setBusinessSettings({...businessSettings,address:e.target.value})} placeholder="عنوان المحل"/></label><label>اسم الفرع الرئيسي<input maxLength={120} value={businessSettings.branchName} onChange={e=>setBusinessSettings({...businessSettings,branchName:e.target.value})}/></label><button className="primary-btn form-submit" type="submit" disabled={settingsSaving}>{settingsSaving?'جارٍ الحفظ...':'حفظ الإعدادات'}</button></form>{notice && <p className="notice">{notice}</p>}</section> : <section className="panel coming-panel"><div className="coming-icon"><ClipboardList size={30}/></div><h2>{active}</h2><p>تم تجهيز القسم ضمن هيكل النظام. سيتم بناء وظائفه وربطها بقاعدة البيانات في مراحل التطوير التالية.</p><span className="coming-tag">قيد التطوير</span></section>}
          <footer>© {new Date().getFullYear()} حلويات الرضوان الشامية <span>•</span> نسخة التطوير الأولية</footer>
        </div>
      </main>
    </div>
  )
}

export default App