<div align="center">

# Kaspersky Config Generator

Prepare Kaspersky installation files in your browser, review the output as you type, and download the configuration to use during installation.

[![Astro](https://img.shields.io/badge/Astro-7.3.5-BC52EE?logo=astro&logoColor=white)](https://astro.build/)
[![Svelte](https://img.shields.io/badge/Svelte-5.57-FF3E00?logo=svelte&logoColor=white)](https://svelte.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

</div>

<!-- ![Kaspersky VM configuration form and live JSON preview](images/page.png) -->

## Choose a generator

| Generator                                                                                        | Use it for                                               | Download                     |
| ------------------------------------------------------------------------------------------------ | -------------------------------------------------------- | ---------------------------- |
| [Kaspersky VM 1.1](https://kadetino.github.io/Kaspersky-config-generator/#vm)                    | Installing Kaspersky VM using unattendedconfigure option | `vm_answers.json`            |
| [KSC Linux 17 Fast Install](https://kadetino.github.io/Kaspersky-config-generator/#fast-install) | Installing KSC Linux using fast_install.py script        | `params.txt`                 |
| [KSC Linux 17 Web Console](https://kadetino.github.io/Kaspersky-config-generator/#web-console)   | Installing and upgrading KSC Web console                 | `ksc-web-console-setup.json` |

The generator runs entirely in your browser.

---
## Docker Compose

```sh
git clone https://github.com/Kadetino/Kaspersky-config-generator.git
cd Kaspersky-config-generator
docker compose up --build -d
docker compose ps
```

Open [http://localhost:8080](http://localhost:8080). The default Compose configuration binds to the local machine only.

---