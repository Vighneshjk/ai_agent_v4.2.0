try:
    from langchain.agents import create_openai_tools_agent
    print("Found in langchain.agents")
except ImportError:
    try:
        from langchain.agents.openai_tools.base import create_openai_tools_agent
        print("Found in langchain.agents.openai_tools.base")
    except ImportError as e:
        print(f"Error: {e}")
