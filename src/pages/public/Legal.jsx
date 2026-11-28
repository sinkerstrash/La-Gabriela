import { useSeo } from '../../lib/seo.js';
import { useConfig } from '../../components/PublicLayout.jsx';
import { PageHead } from './Content.jsx';
import { Ill } from '../../components/art.jsx';

const Box = ({ children }) => <div className="prose-legal mx-auto max-w-3xl space-y-4 px-4 py-10 text-[15px] leading-relaxed text-carbon/85 [&_h2]:mt-8 [&_h2]:font-serif [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:text-turquesa-800 [&_li]:ml-5 [&_li]:list-disc">{children}</div>;
const Pending = () => <p className="rounded-xl bg-oro-100 px-3 py-2 text-sm text-[#5f4700]"><b>Plantilla pendiente de revisión legal.</b> El titular debe completar sus datos identificativos (razón social, NIF, domicilio, email de contacto) antes de publicar.</p>;

export function Privacidad() {
  useSeo('Política de privacidad', 'Política de privacidad de La Gabriela (RGPD y LOPDGDD).');
  const cfg = useConfig();
  const days = 365;
  return (
    <>
      <PageHead kicker="RGPD · LOPDGDD" title="Política de privacidad" icon={Ill.Tenedor} />
      <Box>
        <Pending />
        <h2>Responsable del tratamiento</h2>
        <p>La Gabriela, Plaza Plateros, 3, 11403 Jerez de la Frontera (Cádiz). Teléfono: {cfg?.restaurant?.phones?.[0] || '956 34 47 26'}. [Razón social y NIF pendientes].</p>
        <h2>Qué datos tratamos y para qué</h2>
        <ul>
          <li><b>Reservas (web, WhatsApp o teléfono):</b> nombre, teléfono, email (opcional), fecha, hora, comensales, zona y observaciones. Finalidad: gestionar tu reserva y comunicarnos contigo sobre ella. Base jurídica: tu solicitud y consentimiento (art. 6.1.a y 6.1.b RGPD).</li>
          <li><b>Observaciones sobre alergias:</b> solo si decides indicarlas, para atenderte con seguridad. Puedes comentarlas en el restaurante en lugar de escribirlas.</li>
          <li><b>Conversaciones de WhatsApp:</b> mensajes y número de teléfono, para responder consultas y gestionar solicitudes. Base jurídica: tu solicitud al escribirnos.</li>
        </ul>
        <h2>Asistente automático con inteligencia artificial</h2>
        <p>Nuestro WhatsApp puede responder un asistente automático basado en Claude (Anthropic). Al modelo solo se envía el texto de la conversación necesario para responderte; tu número de teléfono no se le envía. El asistente no puede confirmar reservas: solo registra solicitudes que revisa el personal. Puedes pedir hablar con una persona en cualquier momento.</p>
        <h2>Encargados del tratamiento</h2>
        <ul>
          <li>Vercel Inc. (alojamiento web).</li>
          <li>Supabase Inc. (base de datos).</li>
          <li>Meta Platforms Ireland Ltd. (WhatsApp Business).</li>
          <li>Anthropic PBC (procesamiento de lenguaje del asistente).</li>
        </ul>
        <p>Algunos proveedores pueden tratar datos fuera del EEE con las garantías adecuadas (cláusulas contractuales tipo). [Revisar contratos de encargo].</p>
        <h2>Conservación</h2>
        <p>Reservas: hasta {days} días después de la fecha de la reserva, salvo obligación legal. Conversaciones de WhatsApp: {cfg?.assistant?.retentionDays || 90} días desde el último mensaje; después se eliminan automáticamente.</p>
        <h2>Tus derechos</h2>
        <p>Puedes ejercer los derechos de acceso, rectificación, supresión, oposición, limitación y portabilidad escribiéndonos o en el propio restaurante. Puedes cancelar tu reserva en cualquier momento con tu enlace privado. Si consideras que no hemos atendido tus derechos, puedes reclamar ante la Agencia Española de Protección de Datos (aepd.es).</p>
        <h2>Seguridad</h2>
        <p>Conexión cifrada (HTTPS), acceso al panel solo para personal autorizado con registro de actividad, y claves de servicios guardadas únicamente en el servidor.</p>
      </Box>
    </>
  );
}

export function AvisoLegal() {
  useSeo('Aviso legal', 'Aviso legal del sitio web de La Gabriela.');
  return (
    <>
      <PageHead kicker="LSSI-CE" title="Aviso legal" icon={Ill.Tenedor} />
      <Box>
        <Pending />
        <p>Titular: [razón social], NIF [pendiente], con domicilio en Plaza Plateros, 3, 11403 Jerez de la Frontera (Cádiz).</p>
        <p>Los precios, fotografías y descripciones de la carta son orientativos. La información sobre alérgenos la facilita el restaurante; si tienes cualquier alergia o intolerancia, consulta siempre al personal antes de pedir.</p>
        <p>Esta web no permite pedidos ni pagos online.</p>
      </Box>
    </>
  );
}

export function Cookies() {
  useSeo('Cookies', 'Política de cookies de La Gabriela.');
  return (
    <>
      <PageHead kicker="Transparencia" title="Cookies" icon={Ill.Tenedor} />
      <Box>
        <p>Esta web <b>no usa cookies de publicidad ni de analítica de terceros</b>, por eso no te mostramos un banner.</p>
        <p>Solo se guarda en tu navegador (almacenamiento local) el idioma que eliges en la carta y, si eres personal del restaurante, tu sesión del panel mientras está abierta. Son técnicas y necesarias.</p>
        <p>El mapa de la página de contacto se carga desde OpenStreetMap, que puede registrar tu dirección IP al mostrarlo.</p>
      </Box>
    </>
  );
}
