import axios from 'axios'

const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
  timeout: 90000, // El backend puede tardar ~50s en despertar tras estar inactivo
})

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// ── Reintento ante backend dormido ───────────────────────────────────────────
// Cuando la instancia está dormida o reiniciando, quien responde es la página de
// error del hosting, que no lleva cabeceras CORS. El navegador no puede leerla y
// lo reporta como un error de CORS (o como error de red, sin `response`), aunque
// el origen esté perfectamente autorizado. Reintentar con espera creciente cubre
// el arranque en frío sin que el usuario vea nada.
const REINTENTOS = 3
const ESPERAS_MS = [2000, 5000, 10000]
const ESTADOS_REINTENTABLES = [502, 503, 504]

const esReintentable = (error) => {
  if (error.code === 'ECONNABORTED') return true
  // Sin `response` = error de red o bloqueo CORS: el servidor no contestó.
  if (!error.response) return true
  return ESTADOS_REINTENTABLES.includes(error.response.status)
}

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

client.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token')
      window.location.href = '/login'
      return Promise.reject(error)
    }

    const config = error.config
    if (config && esReintentable(error)) {
      config._intento = config._intento ?? 0
      if (config._intento < REINTENTOS) {
        await esperar(ESPERAS_MS[config._intento])
        config._intento += 1
        return client(config)
      }
    }

    return Promise.reject(error)
  }
)

// Mensaje legible para mostrar al usuario, distinguiendo "no contestó" de
// "contestó con un error", que es justo lo que el toast genérico ocultaba.
export function mensajeDeError(error, porDefecto = 'Error cargando datos') {
  if (!error?.response) {
    return 'No se pudo contactar con el servidor. Puede estar arrancando: probá de nuevo en un minuto.'
  }
  return error.response.data?.detail || `${porDefecto} (${error.response.status})`
}

export default client
