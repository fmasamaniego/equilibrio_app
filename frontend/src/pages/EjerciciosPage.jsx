import { useState, useEffect, useMemo } from 'react'
import { useToast } from '../hooks/useToast'
import { mensajeDeError } from '../api/client'
import * as ejercicioService from '../api/ejercicioService'
import * as grupoService from '../api/grupoMuscularService'
import Modal from '../components/ui/Modal'
import ConfirmDialog from '../components/ui/ConfirmDialog'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import EmptyState from '../components/ui/EmptyState'

const PAGE_SIZE = 20

export default function EjerciciosPage() {
  const { showToast } = useToast()
  const [ejercicios, setEjercicios] = useState([])
  const [grupos, setGrupos] = useState([])
  const [filtroGrupo, setFiltroGrupo] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)

  const [modalEj, setModalEj] = useState(false)
  const [editEj, setEditEj] = useState(null)
  const [formEj, setFormEj] = useState({ nombre: '', descripcion: '', grupo_muscular_id: '' })

  const [modalGrupo, setModalGrupo] = useState(false)
  const [formGrupo, setFormGrupo] = useState({ nombre: '' })
  const [editGrupo, setEditGrupo] = useState(null)

  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteType, setDeleteType] = useState(null)

  const fetchData = async () => {
    setLoading(true)
    try {
      const [ej, gr] = await Promise.all([
        ejercicioService.listar(),
        grupoService.listar(),
      ])
      setEjercicios(ej)
      setGrupos(gr)
    } catch (err) {
      console.error('EjerciciosPage fetchData:', err)
      showToast(mensajeDeError(err), 'error')
    }
    finally { setLoading(false) }
  }

  useEffect(() => { fetchData() }, [])

  // Resetear pÃ¡gina al cambiar filtros
  useEffect(() => { setPage(1) }, [filtroGrupo, busqueda])

  const filtered = useMemo(() => {
    let base = ejercicios
    if (filtroGrupo) base = base.filter((e) => String(e.grupo_muscular_id) === String(filtroGrupo))
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase()
      base = base.filter((e) => e.nombre.toLowerCase().includes(q))
    }
    return [...base].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }, [ejercicios, filtroGrupo, busqueda])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const pageNumbers = useMemo(() => {
    const delta = 2
    const range = []
    for (let i = Math.max(1, page - delta); i <= Math.min(totalPages, page + delta); i++) {
      range.push(i)
    }
    return range
  }, [page, totalPages])

  const openEjModal = (ej = null) => {
    setEditEj(ej)
    setFormEj(ej ? { nombre: ej.nombre, descripcion: ej.descripcion || '', grupo_muscular_id: ej.grupo_muscular_id } : { nombre: '', descripcion: '', grupo_muscular_id: grupos[0]?.id || '' })
    setModalEj(true)
  }

  const saveEj = async (e) => {
    e.preventDefault()
    try {
      const payload = { ...formEj, grupo_muscular_id: Number(formEj.grupo_muscular_id) }
      if (editEj) await ejercicioService.actualizar(editEj.id, payload)
      else await ejercicioService.crear(payload)
      showToast(editEj ? 'Ejercicio actualizado' : 'Ejercicio creado')
      setModalEj(false)
      fetchData()
    } catch { showToast('Error guardando ejercicio', 'error') }
  }

  const openGrupoModal = (g = null) => {
    setEditGrupo(g)
    setFormGrupo(g ? { nombre: g.nombre } : { nombre: '' })
    setModalGrupo(true)
  }

  const saveGrupo = async (e) => {
    e.preventDefault()
    try {
      if (editGrupo) await grupoService.actualizar(editGrupo.id, formGrupo)
      else await grupoService.crear(formGrupo)
      showToast(editGrupo ? 'Grupo actualizado' : 'Grupo creado')
      setModalGrupo(false)
      fetchData()
    } catch { showToast('Error guardando grupo', 'error') }
  }

  const handleDelete = async () => {
    try {
      if (deleteType === 'ejercicio') await ejercicioService.eliminar(deleteTarget)
      else await grupoService.eliminar(deleteTarget)
      showToast('Eliminado correctamente')
      fetchData()
    } catch { showToast('Error al eliminar', 'error') }
  }

  const grupoNombre = (id) =>
    grupos.find((g) => g.id === id)?.nombre || 'Sin grupo'

  if (loading) return <LoadingSpinner />

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold text-gray-900">Ejercicios</h2>
        <div className="flex gap-2">
          <button onClick={() => openGrupoModal()} className="px-3 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200">+ Grupo</button>
          <button onClick={() => openEjModal()} className="px-3 py-2 text-sm bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">+ Ejercicio</button>
        </div>
      </div>

      {/* Grupos */}
      <div className="mb-5">
        <h3 className="text-base font-semibold text-gray-500 uppercase tracking-wide mb-2">Grupos Musculares</h3>
        <div className="flex flex-wrap gap-2">
          {grupos.map((g) => (
            <span key={g.id} className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 px-3 py-2 rounded-lg text-sm">
              {g.nombre}
              <button onClick={() => openGrupoModal(g)} className="text-gray-400 hover:text-indigo-600 ml-1">âœŽ</button>
              <button onClick={() => { setDeleteTarget(g.id); setDeleteType('grupo') }} className="text-gray-400 hover:text-red-600">âœ•</button>
            </span>
          ))}
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col gap-2 mb-4">
        <select
          value={filtroGrupo}
          onChange={(e) => setFiltroGrupo(e.target.value)}
          className="w-full px-3 py-3 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">Todos los grupos</option>
          {grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
        </select>
        <input
          type="text"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar ejercicio..."
          className="w-full px-3 py-3 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      {/* Conteo */}
      <p className="text-sm text-gray-400 mb-3">
        {filtered.length === 0
          ? 'Sin resultados'
          : `Mostrando ${(page - 1) * PAGE_SIZE + 1}â€“${Math.min(page * PAGE_SIZE, filtered.length)} de ${filtered.length} ejercicio${filtered.length !== 1 ? 's' : ''}`
        }
      </p>

      {/* Lista */}
      {filtered.length === 0 ? (
        <EmptyState message="No hay ejercicios" />
      ) : (
        <div className="space-y-2">
          {paginated.map((ej) => (
            <div key={ej.id} className="bg-white rounded-xl border border-gray-200 p-4 flex items-center justify-between">
              <div>
                <p className="font-medium text-gray-900 text-lg">{ej.nombre}</p>
                <p className="text-sm text-gray-500">{grupoNombre(ej.grupo_muscular_id)}{ej.descripcion ? ` Â· ${ej.descripcion}` : ''}</p>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openEjModal(ej)} className="text-sm text-indigo-600 hover:text-indigo-800">Editar</button>
                <button onClick={() => { setDeleteTarget(ej.id); setDeleteType('ejercicio') }} className="text-sm text-red-600 hover:text-red-800">Eliminar</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* PaginaciÃ³n */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-1 mt-5">
          <button
            onClick={() => setPage((p) => p - 1)}
            disabled={page === 1}
            className="px-3 py-2 text-sm rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            â€¹ Ant
          </button>

          {pageNumbers[0] > 1 && (
            <>
              <button onClick={() => setPage(1)} className="w-9 h-9 text-sm rounded-lg hover:bg-gray-100 transition-colors">1</button>
              {pageNumbers[0] > 2 && <span className="px-1 text-gray-400">â€¦</span>}
            </>
          )}

          {pageNumbers.map((n) => (
            <button
              key={n}
              onClick={() => setPage(n)}
              className={`w-9 h-9 text-sm rounded-lg font-medium transition-colors ${
                n === page ? 'bg-indigo-600 text-white' : 'hover:bg-gray-100 text-gray-700'
              }`}
            >
              {n}
            </button>
          ))}

          {pageNumbers[pageNumbers.length - 1] < totalPages && (
            <>
              {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && <span className="px-1 text-gray-400">â€¦</span>}
              <button onClick={() => setPage(totalPages)} className="w-9 h-9 text-sm rounded-lg hover:bg-gray-100 transition-colors">{totalPages}</button>
            </>
          )}

          <button
            onClick={() => setPage((p) => p + 1)}
            disabled={page === totalPages}
            className="px-3 py-2 text-sm rounded-lg text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
          >
            Sig â€º
          </button>
        </div>
      )}

      {/* Modal Ejercicio */}
      <Modal open={modalEj} onClose={() => setModalEj(false)} title={editEj ? 'Editar Ejercicio' : 'Nuevo Ejercicio'}>
        <form onSubmit={saveEj} className="space-y-3">
          <div>
            <label className="block text-base text-gray-700 mb-1">Nombre</label>
            <input value={formEj.nombre} onChange={(e) => setFormEj({ ...formEj, nombre: e.target.value })} required className="w-full px-3 py-3 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <div>
            <label className="block text-base text-gray-700 mb-1">Grupo Muscular</label>
            <select value={formEj.grupo_muscular_id} onChange={(e) => setFormEj({ ...formEj, grupo_muscular_id: e.target.value })} required className="w-full px-3 py-3 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-indigo-500">
              <option value="">Seleccionar</option>
              {grupos.map((g) => <option key={g.id} value={g.id}>{g.nombre}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-base text-gray-700 mb-1">DescripciÃ³n (opcional)</label>
            <input value={formEj.descripcion} onChange={(e) => setFormEj({ ...formEj, descripcion: e.target.value })} className="w-full px-3 py-3 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <button type="submit" className="w-full bg-indigo-600 text-white py-3 rounded-lg text-base font-medium hover:bg-indigo-700">Guardar</button>
        </form>
      </Modal>

      {/* Modal Grupo */}
      <Modal open={modalGrupo} onClose={() => setModalGrupo(false)} title={editGrupo ? 'Editar Grupo' : 'Nuevo Grupo'}>
        <form onSubmit={saveGrupo} className="space-y-3">
          <div>
            <label className="block text-base text-gray-700 mb-1">Nombre</label>
            <input value={formGrupo.nombre} onChange={(e) => setFormGrupo({ ...formGrupo, nombre: e.target.value })} required className="w-full px-3 py-3 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-indigo-500" />
          </div>
          <button type="submit" className="w-full bg-indigo-600 text-white py-3 rounded-lg text-base font-medium hover:bg-indigo-700">Guardar</button>
        </form>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={handleDelete} message="Esta acciÃ³n no se puede deshacer." />
    </div>
  )
}
