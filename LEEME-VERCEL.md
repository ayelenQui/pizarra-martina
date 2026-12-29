# Publicar la pizarra de Martina

Este es un proyecto aparte de la invitación. La página de invitados está en `/` y la del proyector termina en `/pantalla`. La versión usa funciones Node.js de Vercel, Azure SignalR Service y Upstash Redis. Las fotos se comprimen en el celular antes de subirlas. Se guardan en Redis junto a las dedicatorias y sus estilos. La conexión de SignalR solo la usa la vista del proyector. Los invitados mandan el mensaje y el aviso de escritura por HTTPS. El texto sin publicar queda en el celular.

## 1. Crear el proyecto en Vercel

Descomprimí el ZIP en una carpeta nueva. Desde PowerShell, entrá en la carpeta donde están `package.json` y `vercel.json` y ejecutá:

```powershell
npx vercel link
```

Elegí tu cuenta y creá un proyecto nuevo, por ejemplo `pizarra-martina`. También podés crear un repositorio GitHub separado, subir el contenido de este ZIP e importarlo desde Vercel. El archivo `vercel.json` configura la carpeta `public` y la ruta `/pantalla`.

## 2. Conectar Redis

Desde el proyecto de la pizarra, abrí **Storage** y elegí una base **Upstash Redis** existente o creá una. Conectala al entorno **Production**. El proyecto acepta las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN` que instala Vercel, o `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN` si las cargás de forma manual.

Podés compartir una base con la invitación. Los recuerdos se guardan en claves propias de la pizarra. Las pruebas de despliegues Preview usan claves separadas. La carpeta local `datos` de la versión .NET solo contiene los recuerdos de esa instalación y no se importa automáticamente.

## 3. Crear Azure SignalR

En el portal de Azure, creá un recurso **Azure SignalR Service**. Para un proyector podés elegir **Free (F1)**. En la configuración del recurso, elegí **Serverless** como modo de servicio.

En **Keys**, copiá la cadena de conexión primaria y guardala en Vercel, dentro del proyecto de la pizarra, en **Settings → Environment Variables**. Creá `AZURE_SIGNALR_CONNECTION_STRING` para **Production** y guardala como secreto. Conservá la cadena exclusivamente en la configuración del proyecto.

En Azure, abrí **CORS → Allowed origins** y agregá la URL de Vercel en formato `https://tu-proyecto.vercel.app`, sin barra final ni ruta. Usá la URL exacta que abrirás en el proyector. Si usás un dominio propio, agregá también ese dominio.

## 4. Publicar y probar

```powershell
npx vercel --prod
```

Si importaste el repositorio desde GitHub, publicá desde Vercel después de guardar las variables. Si ya había un despliegue, hacé **Redeploy**.

1. Abrí la URL pública con `/pantalla` desde una ventana.
2. Confirmá que diga **En vivo** y abrí el formulario en otro teléfono o pestaña.
3. Escribí y verificá que la pantalla solo indique que alguien está escribiendo.
4. Publicá una dedicatoria con una foto. Verificá que aparezca al instante y siga visible al recargar.
5. El QR final debe apuntar a la URL pública del formulario, sin `/pantalla`.

Los mensajes y las fotos publicados pueden verse en la pizarra desde su URL. Solo se proyecta el contenido que el invitado envía con **Publicar**. Las fotos nuevas se comprimen hasta un máximo de 600 KB cada una, para aprovechar el espacio del plan elegido.

- [Negociación de clientes de Azure SignalR](https://learn.microsoft.com/en-us/azure/azure-signalr/signalr-concept-client-negotiation)
- [CORS en Azure SignalR](https://learn.microsoft.com/en-us/azure/azure-signalr/signalr-resource-faq)
- [Conectar Redis en Vercel](https://vercel.com/docs/redis)
