import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Clock3, FolderPlus, Pencil, Plus, Scissors, Search } from 'lucide-react'
import { api, json } from '../lib/api'
import { useAuth } from '../lib/auth'
import { money } from '../lib/format'
import type { Service } from '../lib/types'
import { Button, Empty, ErrorState, Field, FormActions, Loading, Modal, PageHeading } from '../components/ui'
import { ServiceProductSettings } from '../components/ServiceProductSettings'

const preparationLimit = 500
const schema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(1000),
  preparationInstructions: z.string().trim().max(preparationLimit, `Use ${preparationLimit} characters or fewer.`),
  categoryId: z.string().min(1, 'Choose a category.'),
  durationMinutes: z.number().min(15).max(480).multipleOf(15),
  price: z.number().min(0).max(999999).refine(n => Math.round(n * 100) === n * 100, 'Use up to two decimal places.'),
  active: z.boolean(),
  returnInterval: z.string().trim().refine(value => !value || (/^\d+$/.test(value) && Number(value) >= 1 && Number(value) <= 365), 'Enter a whole number from 1 to 365.'),
  imageUrl: z.union([z.url().startsWith('https://'), z.literal('')]),
})
type Values = z.infer<typeof schema>
type Category = { id: string; name: string }
export default function Services() {
  const user = useAuth()!, cache = useQueryClient()
  const [search, setSearch] = useState(''), [category, setCategory] = useState(''), [filter, setFilter] = useState('active')
  const [editing, setEditing] = useState<Service | null | undefined>(undefined)
  const [addingCategory, setAddingCategory] = useState(false), [categoryName, setCategoryName] = useState('')
  const services = useQuery({ queryKey: ['services'], queryFn: () => api<Service[]>('/api/salon/services') })
  const categories = useQuery({ queryKey: ['categories'], queryFn: () => api<Category[]>('/api/salon/categories') })
  const mutation = useMutation({ mutationFn: () => api('/api/salon/categories', { method: 'POST', body: json({ name: categoryName }) }), onSuccess: () => { setAddingCategory(false); setCategoryName(''); void cache.invalidateQueries({ queryKey: ['categories'] }) } })
  const rows = (services.data ?? []).filter(s => s.name.toLowerCase().includes(search.toLowerCase()) && (!category || s.categoryId === category) && (filter === 'all' || s.active === (filter === 'active')))
  return <><PageHeading title="The things you do beautifully." description="Your service menu. Thoughtfully priced, clearly organised." action={user.role === 'Owner' && <><Button variant="secondary" onClick={() => setAddingCategory(true)}><FolderPlus size={16}/>Add category</Button><Button onClick={() => setEditing(null)}><Plus size={17}/>Add service</Button></>}/><div className="list-toolbar"><label className="search-input"><Search size={17}/><input aria-label="Search services" placeholder="Find a service…" value={search} onChange={e => setSearch(e.target.value)}/></label><div className="filter-group"><select aria-label="Service category" value={category} onChange={e => setCategory(e.target.value)}><option value="">All categories</option>{categories.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select><select aria-label="Service visibility" value={filter} onChange={e => setFilter(e.target.value)}><option value="active">Active services</option><option value="inactive">Inactive services</option><option value="all">All services</option></select></div></div>{services.isPending || categories.isPending ? <Loading/> : services.error || categories.error ? <ErrorState error={services.error ?? categories.error} retry={() => { void services.refetch(); void categories.refetch() }}/> : rows.length === 0 ? <Empty title="Make space for your specialities" description="Add your first service, or change the filters to find an existing one."/> : <section className="panel"><div className="table-scroll"><table className="responsive-table" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Service</th><th scope="col" role="columnheader">Category</th><th scope="col" role="columnheader">Duration</th><th scope="col" role="columnheader">Price</th><th scope="col" role="columnheader">Visibility</th>{user.role === 'Owner' && <th scope="col" role="columnheader"><span className="sr-only">Edit</span></th>}</tr></thead><tbody role="rowgroup">{rows.map(s => <tr role="row" key={s.id}><td role="cell" data-label="Service"><div className="service-cell"><span className="service-icon">{s.imageUrl ? <img src={s.imageUrl} alt="" referrerPolicy="no-referrer"/> : <Scissors size={20} strokeWidth={1.5}/>}</span><div><strong>{s.name}</strong><small>{s.description}</small></div></div></td><td role="cell" data-label="Category">{s.category}</td><td role="cell" data-label="Duration"><span className="duration"><Clock3 size={14}/>{s.durationMinutes} min</span></td><td role="cell" data-label="Price" className="number">{money(s.price)}</td><td role="cell" data-label="Visibility"><span className={s.active ? 'visibility active-visibility' : 'visibility'}>{s.active ? 'Bookable' : 'Hidden'}</span></td>{user.role === 'Owner' && <td role="cell" data-label="Edit"><Button variant="ghost" size="icon" aria-label={`Edit ${s.name}`} onClick={() => setEditing(s)}><Pencil size={16}/></Button></td>}</tr>)}</tbody></table></div></section>}
  <Modal open={editing !== undefined} onOpenChange={open => { if (!open) setEditing(undefined) }} title={editing ? 'Edit service' : 'A new speciality'} description={editing?.name ?? 'Set the details clients will see on your booking page.'}>{editing !== undefined && <ServiceEditor key={editing?.id ?? 'new'} service={editing} categories={categories.data ?? []} onSaved={() => setEditing(undefined)}/>}</Modal>
  <Modal open={addingCategory} onOpenChange={setAddingCategory} title="A place for your services" description="Group similar services so clients can find their favourite."><form className="form-stack" onSubmit={e => { e.preventDefault(); mutation.mutate() }}><Field label="Category name"><input required minLength={1} maxLength={80} value={categoryName} onChange={e => setCategoryName(e.target.value)}/></Field>{mutation.error && <ErrorState error={mutation.error}/>}<FormActions pending={mutation.isPending} label="Add category"/></form></Modal></>
}
function ServiceEditor(props: { service: Service | null; categories: Category[]; onSaved: () => void }) {
  const [showProducts, setShowProducts] = useState(false)
  return <>
    {props.service && <Button className="usage-settings-toggle" type="button" variant="secondary"
      onClick={() => setShowProducts(current => !current)}>
      {showProducts ? 'Back to service details' : 'Products used'}
    </Button>}
    <div hidden={showProducts}><ServiceForm {...props}/></div>
    {showProducts && props.service && <ServiceProductSettings serviceId={props.service.id}/>}
  </>
}
function ServiceForm({ service, categories, onSaved }: { service: Service | null; categories: Category[]; onSaved: () => void }) {
  const cache = useQueryClient()
  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: service
      ? { ...service, imageUrl: service.imageUrl ?? '', returnInterval: service.returnIntervalDays?.toString() ?? '',
        preparationInstructions: service.preparationInstructions ?? '' }
      : { name: '', description: '', categoryId: categories[0]?.id ?? '', durationMinutes: 60, price: 0, active: true,
        imageUrl: '', returnInterval: '', preparationInstructions: '' },
  })
  const mutation = useMutation({ mutationFn: ({ returnInterval, ...values }: Values) => api(`/api/salon/services${service ? `/${service.id}` : ''}`, { method: service ? 'PUT' : 'POST', body: json({ ...values, imageUrl: values.imageUrl || null, returnIntervalDays: returnInterval ? Number(returnInterval) : null }) }), onSuccess: () => { void cache.invalidateQueries({ queryKey: ['services'] }); void cache.invalidateQueries({ queryKey: ['staff-coverage'] }); void cache.invalidateQueries({ queryKey: ['public-salon'] }); void cache.invalidateQueries({ queryKey: ['slots'] }); void cache.invalidateQueries({ queryKey: ['due-rebookings'] }); onSaved() } })
  return <form className="form-stack" onSubmit={handleSubmit(v => mutation.mutate(v))}><Field label="Service name" error={errors.name?.message}><input {...register('name')}/></Field><Field label="Description" error={errors.description?.message}><textarea rows={3} {...register('description')}/></Field>
    <Field label="Preparation instructions (optional)" error={errors.preparationInstructions?.message}
      hint="Clients see this when booking and in appointment emails. Changes apply to new bookings.">
      <textarea rows={3} maxLength={preparationLimit} {...register('preparationInstructions')}/>
    </Field>
    <Field label="Category" error={errors.categoryId?.message}><select {...register('categoryId')}><option value="">Select a category</option>{categories.map(c => <option value={c.id} key={c.id}>{c.name}</option>)}</select></Field><div className="form-grid"><Field label="Duration (minutes)" error={errors.durationMinutes?.message}><input type="number" min={15} max={480} step={15} {...register('durationMinutes', { valueAsNumber: true })}/></Field><Field label="Price (ZAR)" error={errors.price?.message}><input type="number" min={0} max={999999} step="0.01" {...register('price', { valueAsNumber: true })}/></Field></div>
    <Field label="Return interval (days, optional)" error={errors.returnInterval?.message}
      hint="For example, 42 days for colour touch-ups. Leave blank to keep this service off the Due for rebooking list.">
      <input type="number" min={1} max={365} step={1} inputMode="numeric" {...register('returnInterval')}/>
    </Field>
    <Field label="Service image URL (optional)" error={errors.imageUrl?.message} hint="Use an HTTPS image you have permission to display."><input type="url" placeholder="https://…" {...register('imageUrl')}/></Field><label className="checkbox-label"><input type="checkbox" {...register('active')}/><span>Available on the public booking page</span></label><p className="form-hint">Assign this service to a team member before clients can find appointment times. Changes to price or duration apply to new bookings.</p>{mutation.error && <ErrorState error={mutation.error}/>}<FormActions pending={mutation.isPending} label={service ? 'Save service' : 'Add service'}/></form>
}
