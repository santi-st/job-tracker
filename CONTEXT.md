# Job Tracker

Tracker personal de búsqueda laboral: registra las postulaciones de un usuario, sus entrevistas y las notas de cada conversación, y avisa cuando se acerca una entrevista.

El código usa los nombres en inglés indicados entre paréntesis; el glosario se escribe en español.

## Language

**Usuario** (`User`):
Persona que usa el tracker para seguir su propia búsqueda. Es dueña de sus Procesos y solo ella los ve.
_Avoid_: cuenta, cliente

**Proceso** (`JobApplication`):
Una postulación a un puesto concreto en una empresa, de principio a fin. Dos puestos en la misma empresa son dos Procesos; si te vuelven a contactar después de que uno se cerró, es un Proceso nuevo.
_Avoid_: postulación, aplicación, búsqueda, oportunidad

**Estado** (`ApplicationStatus`):
Etapa en la que está un Proceso. Es un conjunto cerrado: `applied`, `interviewing`, `offer`, `accepted`, `rejected` (la empresa lo cerró), `withdrawn` (el Usuario se bajó).
_Avoid_: fase, stage

**Entrevista** (`Interview`):
Un encuentro agendado dentro de un Proceso, en una fecha y hora concretas. Un Proceso acumula varias, y forman su historial. Si se reprograma, sigue siendo la misma Entrevista con otra fecha.
_Avoid_: reunión, llamada, call

**Estado de entrevista** (`InterviewStatus`):
`scheduled`, `completed` o `cancelled`. Que la fecha haya pasado no implica que la Entrevista se haya hecho.

**Próxima entrevista** (`next_interview`):
La Entrevista `scheduled` más cercana en el futuro de un Proceso. Se deriva del historial, no se registra por separado.

**Notificación** (`Notification`):
Aviso que el sistema le manda al Usuario cuando pasa algo relevante en uno de sus Procesos (por ejemplo, que se acerca una Entrevista).
_Avoid_: alerta, mensaje

**Evento** (`event`):
Hecho del dominio que la API comunica al notifier, identificado por un `type` como `application.created`. Un Evento puede derivar en una Notificación.
_Avoid_: mensaje, webhook

**Nota** (`Note`):
Lo que el Usuario registra de una conversación con un recruiter o entrevistador dentro de un Proceso.
_Avoid_: comentario, apunte

**Dueño** (`owner`):
El Usuario al que pertenece un Proceso. Para cualquier otro Usuario, ese Proceso no existe.
