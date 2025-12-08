## **AI Service with Built-in AI Chat Using Self-Hosted AI Model**

### Key notes to remember, this setup runs on Windows OS, you might need to update the setup if it does not work on Mac OS. The good thing is I tried this on Mac OS and it's working, I am assuming you won't be having any issues


HAPPY CHATTING WITH YOUR FIRST SELF-HOSTED AI


### First install docker desktop on your laptop/PC
https://www.docker.com/products/docker-desktop/

### Clone or fork the project and CD to the project directory. I suggest you to fork the project
On your terminal run command below to build the project.

```bash
docker compose up -d --build
```

Pull LLaMA 3 AI model (by default this will pull the model with 8b parameters)
```bash
docker exec -it ollama-cpu ollama pull llama3
```

Check if LlaMA is installed
```bash
docker exec -it ollama-cpu bash
ollama lists
```
you should see something like this
```text
NAME             ID         SIZE      MODIFIED   
llama3:latest    ...        ...       ....
```

Create a `.env` file on the project root directory
```bash
API_KEY=paste-your-generated-key-here
```

To generate a key
  - For user using bash on windows or user using Mac OS/Linux
    ```bash
    openssl rand -hex 32
    ```
  - For user using windows powershell terminal
    ```bash
    [System.Guid]::NewGuid().ToString("N")
    ```

Test your AI, on your terminal run:
```bash
curl -X POST http://localhost:8002/generate \
  -H "X-API-KEY: your_api_key" \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Hi, how are you?", "model": "llama3"}'
```

- Note: Replace `your_api_key` with your own generated key
    

### On the project directory create your react frontend app

```bash
npm create vite@latest my-react-app   
```

### CD to your frontend app and install the following packages:

```text
- tailwindcss
- lucide-react
- react-markdown
- remark-gfm
```

### Run your frontend app
```bash
npm run dev
```

### Change the setup to however you want that suits your needs.
